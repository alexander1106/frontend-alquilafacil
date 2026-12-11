import { Component, model, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse, HttpEventType } from '@angular/common/http';
import { HabitacionesService } from '../../../../../core/services/habitaciones.service';
import { MAX_FOTOS } from '../../../../../core/models/habitacion.model';
import { apiErrorMessage } from '../../../../../core/utils/api-error';
import { fotoUrl } from '../../../../../core/utils/foto-url';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

interface UploadItem {
  id: number;
  name: string;
  progress: number;
  error: string | null;
}

@Component({
  selector: 'app-photo-manager',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './photo-manager.html',
  styleUrl: './photo-manager.css',
})
export class PhotoManager {
  /** Lista final de URLs, en orden. La primera es la portada. */
  fotos = model<string[]>([]);
  /** true mientras hay subidas en curso (para bloquear el guardado del formulario). */
  busy = output<boolean>();

  readonly max = MAX_FOTOS;
  readonly fotoUrl = fotoUrl;

  linkOpen = signal(false);
  linkValue = signal('');
  linkError = signal<string | null>(null);
  generalError = signal<string | null>(null);

  uploads = signal<UploadItem[]>([]);
  failedImages = signal<ReadonlySet<string>>(new Set());

  private queue: { item: UploadItem; file: File }[] = [];
  private running = false;
  private nextId = 1;

  constructor(private readonly service: HabitacionesService) {}

  private pendingCount(): number {
    return this.queue.length + (this.running ? 1 : 0);
  }

  get isFull(): boolean {
    return this.fotos().length + this.pendingCount() >= this.max;
  }

  // ---------- Agregar por enlace ----------
  toggleLink(): void {
    this.linkOpen.update((open) => !open);
    this.linkError.set(null);
    this.generalError.set(null);
  }

  addLink(): void {
    const url = this.linkValue().trim();
    if (this.isFull) {
      this.linkError.set(`Máximo ${this.max} fotos por habitación.`);
      return;
    }
    if (!/^https?:\/\//i.test(url) || !this.isValidUrl(url)) {
      this.linkError.set('Ingresa un enlace válido que empiece con http:// o https://');
      return;
    }
    this.fotos.update((list) => [...list, url]);
    this.linkValue.set('');
    this.linkError.set(null);
  }

  private isValidUrl(value: string): boolean {
    try {
      new URL(value);
      return true;
    } catch {
      return false;
    }
  }

  // ---------- Subir archivos ----------
  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = ''; // permite volver a elegir el mismo archivo
    this.generalError.set(null);

    for (const file of files) {
      if (this.isFull) {
        this.generalError.set(`Máximo ${this.max} fotos por habitación.`);
        break;
      }
      const error = this.validateFile(file);
      const item: UploadItem = { id: this.nextId++, name: file.name, progress: 0, error };
      this.uploads.update((list) => [...list, item]);
      if (!error) this.queue.push({ item, file });
    }
    this.uploadNext();
  }

  private validateFile(file: File): string | null {
    if (!ALLOWED_TYPES.includes(file.type)) return 'Formato no permitido (solo JPG, PNG o WEBP).';
    if (file.size > MAX_BYTES) return 'La imagen supera los 5 MB.';
    if (file.size === 0) return 'La imagen está vacía.';
    return null;
  }

  private updateItem(id: number, patch: Partial<UploadItem>): void {
    this.uploads.update((list) => list.map((u) => (u.id === id ? { ...u, ...patch } : u)));
  }

  private removeItem(id: number): void {
    this.uploads.update((list) => list.filter((u) => u.id !== id));
  }

  /** Sube de a una foto por petición. */
  private uploadNext(): void {
    if (this.running) return;
    const next = this.queue.shift();
    if (!next) {
      this.busy.emit(false);
      return;
    }

    this.running = true;
    this.busy.emit(true);
    const { item, file } = next;
    let uploaded = false;

    this.service.uploadFoto(file).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.UploadProgress && event.total) {
          this.updateItem(item.id, { progress: Math.round((100 * event.loaded) / event.total) });
        } else if (event.type === HttpEventType.Response) {
          const body = event.body as { data?: { url?: string }; url?: string } | null;
          const url = body?.data?.url ?? body?.url;
          if (url) {
            uploaded = true;
            this.fotos.update((list) => [...list, url]);
            this.removeItem(item.id);
          }
        }
      },
      error: (err: unknown) => {
        this.updateItem(item.id, { error: this.uploadError(err), progress: 0 });
        this.running = false;
        this.uploadNext();
      },
      complete: () => {
        if (!uploaded) this.updateItem(item.id, { error: 'No se recibió la URL de la imagen.' });
        this.running = false;
        this.uploadNext();
      },
    });
  }

  private uploadError(err: unknown): string {
    if (err instanceof HttpErrorResponse && err.status === 413) return 'La imagen supera los 5 MB.';
    return apiErrorMessage(err, 'No se pudo subir la imagen.');
  }

  dismissUpload(id: number): void {
    this.removeItem(id);
  }

  // ---------- Quitar y portada ----------
  remove(index: number): void {
    this.fotos.update((list) => list.filter((_, i) => i !== index));
  }

  makeCover(index: number): void {
    this.fotos.update((list) => {
      if (index <= 0 || index >= list.length) return list;
      const next = [...list];
      const [photo] = next.splice(index, 1);
      return [photo, ...next];
    });
  }

  markFailed(url: string): void {
    this.failedImages.update((set) => new Set(set).add(url));
  }
}

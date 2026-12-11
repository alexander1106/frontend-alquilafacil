import { Injectable } from '@angular/core';
import Swal, { SweetAlertIcon } from 'sweetalert2';

/** Avisos al usuario con SweetAlert: los de éxito se cierran solos, los de error esperan. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  success(message: string): void {
    this.mostrar('success', '¡Listo!', message, 2200);
  }

  info(message: string): void {
    this.mostrar('info', 'Aviso', message, 3000);
  }

  error(message: string): void {
    this.mostrar('error', 'No se pudo completar', message);
  }

  private mostrar(icon: SweetAlertIcon, title: string, text: string, timer?: number): void {
    void Swal.fire({
      icon,
      title,
      text,
      timer,
      timerProgressBar: !!timer,
      showConfirmButton: !timer,
      confirmButtonText: 'Entendido',
      confirmButtonColor: '#0b8a8f',
    });
  }
}

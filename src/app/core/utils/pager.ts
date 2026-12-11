import { WritableSignal, computed, signal } from '@angular/core';

export const PAGE_SIZE_OPTIONS = [6, 9, 12, 24];
export const DEFAULT_PAGE_SIZE = 9;

/** Paginación en cliente sobre una lista reactiva (ya filtrada). */
export class Pager<T> {
  readonly page = signal(1);
  readonly pageSize: WritableSignal<number>;

  readonly total = computed(() => this.source().length);
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
  /** La página se ajusta sola si la lista se acorta (por filtros o al eliminar). */
  readonly currentPage = computed(() => Math.min(this.page(), this.pageCount()));

  private readonly start = computed(() => (this.currentPage() - 1) * this.pageSize());
  readonly items = computed(() => this.source().slice(this.start(), this.start() + this.pageSize()));
  readonly from = computed(() => (this.total() === 0 ? 0 : this.start() + 1));
  readonly to = computed(() => Math.min(this.start() + this.pageSize(), this.total()));

  constructor(private readonly source: () => T[], initialPageSize = DEFAULT_PAGE_SIZE) {
    this.pageSize = signal(initialPageSize);
  }

  goTo(page: number): void {
    this.page.set(Math.min(Math.max(1, page), this.pageCount()));
  }

  setPageSize(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
  }

  reset(): void {
    this.page.set(1);
  }
}

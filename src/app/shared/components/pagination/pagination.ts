import { Component, computed, input } from '@angular/core';
import { PAGE_SIZE_OPTIONS, Pager } from '../../../core/utils/pager';

@Component({
  selector: 'app-pagination',
  standalone: true,
  templateUrl: './pagination.html',
  styleUrl: './pagination.css',
})
export class Pagination {
  pager = input.required<Pager<unknown>>();
  sizes = input<number[]>(PAGE_SIZE_OPTIONS);

  /** Números de página con elipsis (null) cuando hay muchas: 1 … 4 5 6 … 20 */
  readonly pages = computed<(number | null)[]>(() => {
    const p = this.pager();
    const count = p.pageCount();
    const current = p.currentPage();

    if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);

    const result: (number | null)[] = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(count - 1, current + 1);
    if (start > 2) result.push(null);
    for (let n = start; n <= end; n++) result.push(n);
    if (end < count - 1) result.push(null);
    result.push(count);
    return result;
  });

  onSizeChange(value: string): void {
    this.pager().setPageSize(Number(value));
  }
}

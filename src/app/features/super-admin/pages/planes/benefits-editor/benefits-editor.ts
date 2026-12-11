import { Component, ElementRef, input, model } from '@angular/core';

@Component({
  selector: 'app-benefits-editor',
  standalone: true,
  templateUrl: './benefits-editor.html',
  styleUrl: './benefits-editor.css',
})
export class BenefitsEditor {
  items = model<string[]>([]);
  maxLength = input(200);

  constructor(private readonly host: ElementRef<HTMLElement>) {}

  update(index: number, value: string): void {
    this.items.update((list) => list.map((item, i) => (i === index ? value : item)));
  }

  add(): void {
    this.items.update((list) => [...list, '']);
    setTimeout(() => {
      const inputs = this.host.nativeElement.querySelectorAll<HTMLInputElement>('input');
      inputs[inputs.length - 1]?.focus();
    });
  }

  remove(index: number): void {
    this.items.update((list) => list.filter((_, i) => i !== index));
  }

  move(index: number, direction: -1 | 1): void {
    const target = index + direction;
    this.items.update((list) => {
      if (target < 0 || target >= list.length) return list;
      const next = [...list];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }
}

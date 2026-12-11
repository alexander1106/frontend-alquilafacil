import { signal } from '@angular/core';
import { Pager } from './pager';

describe('Pager', () => {
  const numeros = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

  it('shows the first page by default', () => {
    const pager = new Pager(() => numeros(25), 10);

    expect(pager.items()).toEqual(numeros(10));
    expect(pager.pageCount()).toBe(3);
    expect(pager.from()).toBe(1);
    expect(pager.to()).toBe(10);
  });

  it('moves between pages and clamps out-of-range requests', () => {
    const pager = new Pager(() => numeros(25), 10);

    pager.goTo(3);
    expect(pager.items()).toEqual([21, 22, 23, 24, 25]);
    expect(pager.to()).toBe(25);

    pager.goTo(99);
    expect(pager.currentPage()).toBe(3);

    pager.goTo(-5);
    expect(pager.currentPage()).toBe(1);
  });

  it('goes back to page 1 when the page size changes', () => {
    const pager = new Pager(() => numeros(25), 10);
    pager.goTo(3);

    pager.setPageSize(6);

    expect(pager.currentPage()).toBe(1);
    expect(pager.pageCount()).toBe(5);
  });

  it('reports an empty list without breaking', () => {
    const pager = new Pager(() => [], 10);

    expect(pager.items()).toEqual([]);
    expect(pager.pageCount()).toBe(1);
    expect(pager.from()).toBe(0);
    expect(pager.to()).toBe(0);
  });

  it('adjusts the current page by itself when the list shrinks', () => {
    const lista = signal(numeros(25));
    const pager = new Pager(() => lista(), 10);
    pager.goTo(3);

    lista.set(numeros(12));

    expect(pager.currentPage()).toBe(2);
    expect(pager.items()).toEqual([11, 12]);
  });
});

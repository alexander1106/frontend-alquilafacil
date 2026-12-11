import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ToolbarAdmin } from './toolbar-admin';

describe('ToolbarAdmin', () => {
  let component: ToolbarAdmin;
  let fixture: ComponentFixture<ToolbarAdmin>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ToolbarAdmin]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ToolbarAdmin);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

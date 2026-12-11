import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ToolbarSuperAdmin } from './toolbar-super-admin';

describe('ToolbarSuperAdmin', () => {
  let component: ToolbarSuperAdmin;
  let fixture: ComponentFixture<ToolbarSuperAdmin>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ToolbarSuperAdmin]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ToolbarSuperAdmin);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { SuperAdmin } from './super-admin';

describe('SuperAdmin', () => {
  let component: SuperAdmin;
  let fixture: ComponentFixture<SuperAdmin>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SuperAdmin],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(SuperAdmin);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-header-super-admin',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './header-super-admin.html',
  styleUrl: './header-super-admin.css',
})
export class HeaderSuperAdmin {
  @Input() sedes = '';
  @Input() menuOpen = false;

  @Output() menuToggle = new EventEmitter<void>();
  @Output() logout = new EventEmitter<void>();

  onLogoutClick(): void {
    this.logout.emit();
  }
}

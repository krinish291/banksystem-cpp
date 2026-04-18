import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './users.component.html'
})
export class UsersComponent implements OnInit {
  users: any[] = [];
  name = '';
  email = '';
  phone = '';
  message = '';
  messageType = '';

  constructor(private api: ApiService) {}

  ngOnInit() { this.loadUsers(); }

  loadUsers() {
    this.api.getUsers().subscribe({
      next: (res: any) => this.users = res.data || [],
      error: () => this.showMessage('Failed to load users', 'error')
    });
  }

  createUser() {
    if (!this.name || !this.email) {
      this.showMessage('Name and email are required', 'error');
      return;
    }
    this.api.createUser(this.name, this.email, this.phone).subscribe({
      next: () => {
        this.showMessage('User created successfully', 'success');
        this.name = ''; this.email = ''; this.phone = '';
        this.loadUsers();
      },
      error: (err) => this.showMessage(err.error?.error || 'Failed to create user', 'error')
    });
  }

  showMessage(msg: string, type: string) {
    this.message = msg;
    this.messageType = type;
    setTimeout(() => this.message = '', 3000);
  }
}

import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-accounts',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './accounts.component.html'
})
export class AccountsComponent implements OnInit {
  users: any[] = [];
  accounts: any[] = [];
  selectedUserId: number | null = null;
  message = '';
  messageType = '';

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.api.getUsers().subscribe({
      next: (res: any) => this.users = res.data || []
    });
  }

  onUserChange() {
    if (this.selectedUserId) this.loadAccounts();
    else this.accounts = [];
  }

  loadAccounts() {
    if (!this.selectedUserId) return;
    this.api.getUserAccounts(this.selectedUserId).subscribe({
      next: (res: any) => this.accounts = res.data || [],
      error: () => this.showMessage('Failed to load accounts', 'error')
    });
  }

  openAccount() {
    if (!this.selectedUserId) {
      this.showMessage('Select a user first', 'error');
      return;
    }
    this.api.openAccount(this.selectedUserId).subscribe({
      next: (res: any) => {
        this.showMessage(`Account ${res.data.account_number} opened`, 'success');
        this.loadAccounts();
      },
      error: (err) => this.showMessage(err.error?.error || 'Failed to open account', 'error')
    });
  }

  closeAccount(accountId: number) {
    this.api.closeAccount(accountId).subscribe({
      next: () => {
        this.showMessage('Account closed', 'success');
        this.loadAccounts();
      },
      error: (err) => this.showMessage(err.error?.error || 'Failed to close account', 'error')
    });
  }

  showMessage(msg: string, type: string) {
    this.message = msg;
    this.messageType = type;
    setTimeout(() => this.message = '', 3000);
  }
}

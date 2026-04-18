import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-transactions',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './transactions.component.html'
})
export class TransactionsComponent implements OnInit {
  users: any[] = [];
  accounts: any[] = [];
  transactions: any[] = [];

  selectedUserId: number | null = null;
  selectedAccountId: number | null = null;
  amount: number | null = null;
  description = '';
  message = '';
  messageType = '';

  constructor(private api: ApiService) {}

  ngOnInit() {
    this.api.getUsers().subscribe({
      next: (res: any) => this.users = res.data || []
    });
  }

  onUserChange() {
    this.accounts = [];
    this.transactions = [];
    this.selectedAccountId = null;
    if (this.selectedUserId) {
      this.api.getUserAccounts(this.selectedUserId).subscribe({
        next: (res: any) => this.accounts = (res.data || []).filter((a: any) => a.status === 'active')
      });
    }
  }

  onAccountChange() {
    if (this.selectedAccountId) this.loadTransactions();
    else this.transactions = [];
  }

  loadTransactions() {
    if (!this.selectedAccountId) return;
    this.api.getTransactions(this.selectedAccountId).subscribe({
      next: (res: any) => this.transactions = res.data || [],
      error: () => this.showMessage('Failed to load transactions', 'error')
    });
  }

  transact(type: 'credit' | 'debit') {
    if (!this.selectedAccountId || !this.amount || this.amount <= 0) {
      this.showMessage('Select an account and enter a valid amount', 'error');
      return;
    }

    const call = type === 'credit'
      ? this.api.credit(this.selectedAccountId, this.amount, this.description)
      : this.api.debit(this.selectedAccountId, this.amount, this.description);

    call.subscribe({
      next: (res: any) => {
        this.showMessage(`${type === 'credit' ? 'Credit' : 'Debit'} successful. Balance: ${res.data.balance}`, 'success');
        this.amount = null;
        this.description = '';
        this.loadTransactions();
      },
      error: (err) => this.showMessage(err.error?.error || `${type} failed`, 'error')
    });
  }

  showMessage(msg: string, type: string) {
    this.message = msg;
    this.messageType = type;
    setTimeout(() => this.message = '', 3000);
  }
}

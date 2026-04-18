import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-transfers',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './transfers.component.html'
})
export class TransfersComponent implements OnInit {
  accounts: any[] = [];
  fromAccountId: number | null = null;
  toAccountId: number | null = null;
  amount: number | null = null;
  description = '';
  message = '';
  messageType = '';

  constructor(private api: ApiService) {}

  ngOnInit() { this.loadAccounts(); }

  loadAccounts() {
    this.api.getActiveAccounts().subscribe({
      next: (res: any) => this.accounts = res.data || [],
      error: () => this.showMessage('Failed to load accounts', 'error')
    });
  }

  get toAccounts() {
    return this.accounts.filter(a => +a.id !== this.fromAccountId);
  }

  transfer() {
    if (!this.fromAccountId || !this.toAccountId) {
      this.showMessage('Select both source and destination accounts', 'error');
      return;
    }
    if (!this.amount || this.amount <= 0) {
      this.showMessage('Enter a valid amount', 'error');
      return;
    }

    this.api.transfer(this.fromAccountId, this.toAccountId, this.amount, this.description).subscribe({
      next: (res: any) => {
        this.showMessage(
          `Transfer successful. From balance: ${res.data.from_balance}, To balance: ${res.data.to_balance}`,
          'success'
        );
        this.amount = null;
        this.description = '';
        this.loadAccounts();
      },
      error: (err) => this.showMessage(err.error?.error || 'Transfer failed', 'error')
    });
  }

  showMessage(msg: string, type: string) {
    this.message = msg;
    this.messageType = type;
    setTimeout(() => this.message = '', 4000);
  }
}

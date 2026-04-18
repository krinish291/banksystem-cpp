import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private base = '/api';

  constructor(private http: HttpClient) {}

  // Users
  getUsers(): Observable<any> {
    return this.http.get(`${this.base}/users`);
  }

  createUser(name: string, email: string, phone: string): Observable<any> {
    return this.http.post(`${this.base}/users`, { name, email, phone });
  }

  // Accounts
  getUserAccounts(userId: number): Observable<any> {
    return this.http.get(`${this.base}/accounts/user/${userId}`);
  }

  openAccount(userId: number): Observable<any> {
    return this.http.post(`${this.base}/accounts/open`, { user_id: userId });
  }

  closeAccount(accountId: number): Observable<any> {
    return this.http.post(`${this.base}/accounts/close`, { account_id: accountId });
  }

  // Transactions
  credit(accountId: number, amount: number, description: string): Observable<any> {
    return this.http.post(`${this.base}/transactions/credit`, {
      account_id: accountId, amount, description
    });
  }

  debit(accountId: number, amount: number, description: string): Observable<any> {
    return this.http.post(`${this.base}/transactions/debit`, {
      account_id: accountId, amount, description
    });
  }

  getTransactions(accountId: number): Observable<any> {
    return this.http.get(`${this.base}/transactions/${accountId}`);
  }

  // Transfers
  getActiveAccounts(): Observable<any> {
    return this.http.get(`${this.base}/accounts/active`);
  }

  transfer(fromAccountId: number, toAccountId: number, amount: number, description: string): Observable<any> {
    return this.http.post(`${this.base}/transactions/transfer`, {
      from_account_id: fromAccountId, to_account_id: toAccountId, amount, description
    });
  }
}

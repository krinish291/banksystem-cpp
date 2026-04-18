import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <nav>
      <span class="brand">Banking System</span>
      <a routerLink="/users" routerLinkActive="active">Users</a>
      <a routerLink="/accounts" routerLinkActive="active">Accounts</a>
      <a routerLink="/transactions" routerLinkActive="active">Transactions</a>
      <a routerLink="/transfers" routerLinkActive="active">Transfers</a>
    </nav>
    <div class="container">
      <router-outlet></router-outlet>
    </div>
  `
})
export class AppComponent {}

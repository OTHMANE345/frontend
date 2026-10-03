import { Routes } from '@angular/router';
import { LoginComponent } from './pages/login/login.component';
import { ProductCardsComponent } from './pages/product-cards/product-cards.component';
import { TableComponent } from './pages/table/table.component';
import { NavbarSidebarComponent } from './pages/navbar-sidebar/navbar-sidebar.component';
import { HomeComponent } from './pages/home/home.component';

export const routes: Routes = [
    {
        path: 'login',
        component: LoginComponent
    },
    {
        path: 'productCards',
        component: ProductCardsComponent
    },
    {
        path: 'table',
        component: TableComponent
    },
    {
        path: 'nav',
        component: NavbarSidebarComponent
    },
    {
        path: 'home',
        component: HomeComponent
    }
];

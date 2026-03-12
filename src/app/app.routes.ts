import { Routes } from '@angular/router';
import { LoginComponent } from './pages/login/login.component';
import { ProductCardsComponent } from './pages/product-cards/product-cards.component';

export const routes: Routes = [
    {
        path: 'login',
        component: LoginComponent
    },
    {
        path: 'productCards',
        component: ProductCardsComponent
    }
];

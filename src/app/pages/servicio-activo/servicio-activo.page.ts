import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { IonContent } from '@ionic/angular/standalone';

@Component({
  selector: 'app-servicio-activo',
  templateUrl: './servicio-activo.page.html',
  styleUrls: ['./servicio-activo.page.scss'],
  standalone: true,
  imports: [IonContent, CommonModule],
})
export class ServicioActivoPage {}

import { Component, OnInit } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  imports: [IonApp, IonRouterOutlet],
})
export class AppComponent implements OnInit {
  constructor() {}

  async ngOnInit(): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    try {
      // setOverlaysWebView y setStyle aplican tanto en Android como en iOS.
      await StatusBar.setOverlaysWebView({ overlay: false });
      await StatusBar.setStyle({ style: Style.Dark });
      // En @capacitor/status-bar, setBackgroundColor solo está soportado en Android;
      // en iOS el fondo de la barra de estado hereda el color de html/body (#121415).
      if (Capacitor.getPlatform() === 'android') {
        await StatusBar.setBackgroundColor({ color: '#121415' });
      }
    } catch (error) {
      console.warn('[StatusBar] No se pudo configurar la barra de estado:', error);
    }
  }
}

import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './app-header.component.html',
})
export class AppHeaderComponent {
  @Input() title = 'MOVEX';
  @Input() isBrandTitle = false;
  @Input() backLink?: string;
  @Input() avatarUrl?: string | null;
  @Input() showAvatar = true;
}

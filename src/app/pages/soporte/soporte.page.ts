import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IonContent } from '@ionic/angular/standalone';
import {
  SupportService,
  SupportTicket,
} from '../../core/services/support.service';

@Component({
  selector: 'app-soporte',
  templateUrl: './soporte.page.html',
  styleUrls: ['./soporte.page.scss'],
  standalone: true,
  imports: [IonContent, RouterLink, CommonModule, FormsModule],
})
export class SoportePage implements OnInit {
  private supportService = inject(SupportService);

  tickets: SupportTicket[] = [];
  loadingTickets = true;
  selectedTicket: SupportTicket | null = null;
  loadingTicketDetail = false;

  // Form fields for new ticket
  subject = '';
  description = '';
  submitting = false;

  // Reply fields
  replyText = '';
  sendingReply = false;
  successNotification: string | null = null;
  errorNotification: string | null = null;

  ngOnInit() {
    this.loadTickets();
  }

  loadTickets() {
    this.loadingTickets = true;
    this.supportService.getTickets().subscribe({
      next: (data) => {
        this.tickets = data || [];
        this.loadingTickets = false;
      },
      error: (err) => {
        console.error('Error loading user support tickets:', err);
        this.loadingTickets = false;
      },
    });
  }

  selectTicket(ticket: SupportTicket) {
    this.loadingTicketDetail = true;
    this.supportService.getTicketById(ticket.id).subscribe({
      next: (fullTicket) => {
        this.selectedTicket = fullTicket;
        this.loadingTicketDetail = false;
      },
      error: (err) => {
        console.error('Error fetching ticket messages:', err);
        this.selectedTicket = ticket;
        this.loadingTicketDetail = false;
      },
    });
  }

  closeTicketDetail() {
    this.selectedTicket = null;
    this.replyText = '';
  }

  onCreateTicket(event: Event) {
    event.preventDefault();
    if (!this.subject.trim() || !this.description.trim()) {
      return;
    }

    this.submitting = true;
    this.errorNotification = null;
    this.successNotification = null;

    this.supportService
      .createTicket({
        subject: this.subject.trim(),
        description: this.description.trim(),
      })
      .subscribe({
        next: (created) => {
          this.subject = '';
          this.description = '';
          this.submitting = false;
          this.loadTickets();
          this.successNotification =
            'Ticket creado con éxito. Un asesor te responderá pronto.';
          setTimeout(() => (this.successNotification = null), 4000);
        },
        error: (err) => {
          console.error('Error creating ticket:', err);
          this.submitting = false;
          this.errorNotification =
            err?.error?.message || 'Error al crear el ticket de soporte';
          setTimeout(() => (this.errorNotification = null), 4000);
        },
      });
  }

  onSendReply() {
    if (!this.selectedTicket || !this.replyText.trim() || this.sendingReply)
      return;

    this.sendingReply = true;
    const msg = this.replyText.trim();

    this.supportService.addMessage(this.selectedTicket.id, msg).subscribe({
      next: (created) => {
        if (!this.selectedTicket!.messages) {
          this.selectedTicket!.messages = [];
        }
        this.selectedTicket!.messages.push(created);
        this.replyText = '';
        this.sendingReply = false;
      },
      error: (err) => {
        console.error('Error sending message:', err);
        this.sendingReply = false;
        alert(err?.error?.message || 'Error al enviar el mensaje');
      },
    });
  }
}

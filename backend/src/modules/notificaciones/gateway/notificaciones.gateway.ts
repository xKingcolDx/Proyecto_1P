import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Injectable } from '@nestjs/common';

@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/notificaciones',
})
@Injectable()
export class NotificacionesGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private userSockets: Map<number, Set<string>> = new Map(); // userId -> Set<socketId>

  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth?.token || client.handshake.query?.token;
      if (!token) {
        client.disconnect();
        return;
      }

      const payload = this.jwtService.verify(token, {
        secret: this.configService.get('JWT_SECRET'),
      });

      const userId = payload.sub;
      if (!this.userSockets.has(userId)) {
        this.userSockets.set(userId, new Set());
      }
      this.userSockets.get(userId)!.add(client.id);
      client.data.userId = userId;

      console.log(`🔌 Cliente conectado: userId=${userId}, socketId=${client.id}`);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const userId = client.data.userId;
    if (userId && this.userSockets.has(userId)) {
      this.userSockets.get(userId)!.delete(client.id);
      if (this.userSockets.get(userId)!.size === 0) {
        this.userSockets.delete(userId);
      }
    }
    console.log(`🔌 Cliente desconectado: socketId=${client.id}`);
  }

  // Método público para emitir a un usuario específico
  emitirAUsuario(userId: number, evento: string, data: any) {
    const sockets = this.userSockets.get(userId);
    if (sockets) {
      sockets.forEach((socketId) => {
        this.server.to(socketId).emit(evento, data);
      });
    }
  }

  // Emitir a múltiples usuarios
  emitirAUsuarios(userIds: number[], evento: string, data: any) {
    userIds.forEach((id) => this.emitirAUsuario(id, evento, data));
  }

  // Emitir a todos los conectados (broadcast)
  emitirATodos(evento: string, data: any) {
    this.server.emit(evento, data);
  }

  @SubscribeMessage('marcarLeida')
  handleMarcarLeida(@ConnectedSocket() client: Socket, @MessageBody() data: { notificacionId: number }) {
    // El cliente confirma recepción vía WebSocket (opcional)
    return { success: true, notificacionId: data.notificacionId };
  }
}
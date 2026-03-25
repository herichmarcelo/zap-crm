import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { Team } from './team.entity';

@Entity()
export class WhatsAppInstance {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  instanceId: string; // The ID used in WhatsMiau

  @Column()
  name: string;

  @Column({ nullable: true })
  ownerJid: string;

  /** Dígitos do número WhatsApp (ex.: 554588206525) — opcional; usado na limpeza do store whatsmeow. */
  @Column({ name: 'owner_phone', nullable: true })
  ownerPhone?: string;

  @Column({ default: 'disconnected' })
  status: string;

  @ManyToOne(() => Team, { nullable: true })
  team: Team;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

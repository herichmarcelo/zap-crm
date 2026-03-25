import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  ManyToMany,
  JoinTable,
  CreateDateColumn,
  BeforeInsert,
} from 'typeorm';
import { randomUUID } from 'crypto';
import { Conversation } from './conversation.entity';
import { Team } from './team.entity';

@Entity()
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  /** UUID exibido no perfil (modal de usuário) */
  @Column({ type: 'varchar', length: 36, unique: true, nullable: true })
  publicProfileId: string | null;

  @Column({ type: 'varchar', unique: true })
  email: string;

  /**
   * Hash bcrypt (nunca texto plano).
   * Coluna física no Postgres/SQLite: `password` (legado).
   */
  @Column({ type: 'varchar', name: 'password', select: false })
  passwordHash: string;

  @Column({ type: 'varchar' })
  name: string;

  @Column({ type: 'varchar', nullable: true })
  phone: string | null;

  /** URL pública da foto de perfil */
  @Column({ name: 'photo_url', type: 'varchar', length: 255, nullable: true })
  photoUrl: string | null;

  @Column({ type: 'varchar', nullable: true })
  attendanceNickname: string | null;

  @Column({ type: 'boolean', default: false })
  signatureEnabled: boolean;

  @Column({ type: 'varchar', length: 16, default: 'agent' })
  role: 'admin' | 'agent';

  /**
   * Legado (antes do N:N): primeira equipe / FK antiga.
   * Mantido para backfill e compatibilidade até remoção futura da coluna.
   */
  @Column({ type: 'int', nullable: true })
  teamId: number | null;

  @CreateDateColumn()
  createdAt: Date;

  @OneToMany(() => Conversation, (conversation) => conversation.agent)
  conversations: Conversation[];

  @ManyToMany(() => Team, (team) => team.members)
  @JoinTable({
    name: 'users_teams_team',
    joinColumn: { name: 'userId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'teamId', referencedColumnName: 'id' },
  })
  teams: Team[];

  @BeforeInsert()
  ensurePublicProfileId() {
    if (!this.publicProfileId) this.publicProfileId = randomUUID();
  }
}

import React from 'react';
import { MessageCircle } from 'lucide-react';

const BTN_CONFIGURE =
  'bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg px-6 py-2 shadow-md transition-colors';

export const Integrations = ({
  onNavigate,
}: {
  onNavigate?: (target: string) => void;
}) => {
  return (
    <div className="max-w-[1200px] mx-auto py-10 px-6 animate-in fade-in duration-500">
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        
        <IntegrationRow 
          icon={
            <div className="w-16 h-16 flex items-center justify-center p-2">
              <img src="/whatsmiau-logo.png" alt="WhatsMiau Logo" className="w-full h-full object-contain" />
            </div>
          }
          title="Integração Nativa WhatsMiau"
          description="Acesse o painel central para escanear o QR Code, checar o status de conexão do seu número e forçar a sincronização via webhook do aparelho host."
          onClick={() => onNavigate && onNavigate('whatsmiau')}
          buttonClassName={BTN_CONFIGURE}
        />

        <IntegrationRow 
          icon={
            <div className="w-16 h-16 flex items-center justify-center p-2">
              <img
                src="/telegram.webp"
                alt="Telegram"
                className="w-14 h-14 object-contain"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/telegram.svg';
                }}
              />
            </div>
          }
          title="Telegram Bot (Omnichannel)"
          description="Conecte um bot criado no BotFather. Em breve as mensagens aparecerão na mesma caixa de Atendimentos do WhatsApp (webhook e Socket.io nas próximas fases)."
          onClick={() => onNavigate && onNavigate('telegram_config')}
          buttonClassName={BTN_CONFIGURE}
        />

        <IntegrationRow 
          icon={
            <div className="w-16 h-16 flex items-center justify-center p-2">
              <img src="/shopee.webp" alt="Shopee" className="w-14 h-14 object-contain" />
            </div>
          }
          title="Shopee Open Platform"
          description="Conecte sua loja para sincronizar pedidos, status de logística e faturamento em tempo real diretamente no seu Funil de Vendas."
          onClick={() => onNavigate && onNavigate('shopee_config')}
          buttonClassName={BTN_CONFIGURE}
        />

        <IntegrationRow 
          icon={
            <div className="relative w-16 h-12 bg-emerald-600 rounded-lg flex items-center justify-center shadow-md">
              <span className="text-white font-bold text-xs uppercase leading-tight absolute left-2 top-2">Botão de<br/>WhatsApp<br/>em seu site</span>
              <MessageCircle className="w-6 h-6 text-white absolute bottom-1 right-1 fill-white" />
            </div>
          }
          title="Botão do WhatsApp e tag de rastreamento"
          description="Capturar as informações de contato de um cliente ou visitante do seu site pode ser essencial para o seu atendimento, por isso o criamos um botão de WhatsApp inteligente. Com o botão de WhatsApp, você conseguirá capturar duas informações do visitante, o número de telefone e a origem do visitante. Ao clicar no botão, o formulário registra o nome, telefone e e-mail antes do início do atendimento. Ao mesmo tempo, registra, se houver, a campanha que originou a visita, por exemplo um anúncio no Facebook, Instagram, ou Google."
          buttonClassName={BTN_CONFIGURE}
        />

        <IntegrationRow 
          icon={<img src="/webhook-240.png" alt="Webhooks Logo" className="w-14 h-14 object-contain" />}
          title="Webhooks"
          description="O envio de eventos por webhook é o mecanismo utilizado para notificar o seu sistema quando uma variedade de interações ou eventos acontecem, incluindo quando uma pessoa envia uma mensagem ou um contato é alterado. Os eventos são enviados como solicitações POST para uma URL definida por você."
          buttonClassName={BTN_CONFIGURE}
        />

        <IntegrationRow 
          icon={<img src="/api-logo.png" alt="API Logo" className="w-14 h-14 object-contain" />}
          title="Integração via API"
          description="Usando a API, você poderá integrar seu sistema para iniciar conversas através de modelos de mensagem e interagir com seus contatos. Para uso da API será necessário gerar um token de acesso. Conversas iniciadas pela API seguem a mesma política de consumo e limites de conversas definidos pelo WhatsApp."
          buttonClassName={BTN_CONFIGURE}
        />

        <IntegrationRow 
          icon={
            <div className="flex items-center gap-1 font-black text-2xl tracking-tighter text-slate-900">
              <span className="text-[#B51E77] italic text-3xl">/I</span> make
            </div>
          }
          title="Automações via Make.com"
          description="A HelenaCRM possui integrações nativas na plataforma de automações 'Make.com'. A partir deste painel é possível obter instruções e gerar o token para executar as integrações."
          buttonClassName={BTN_CONFIGURE}
        />

        <IntegrationRow 
          icon={
            <img src="/n8n-logo.png" alt="n8n Logo" className="w-14 h-14 object-contain" />
          }
          title="Automações via N8N"
          description="A HelenaCRM possui integrações nativas na plataforma de automações 'N8N'. A partir deste painel é possível obter instruções e gerar o token para executar as integrações."
          isLast={true}
          buttonClassName={BTN_CONFIGURE}
        />

      </div>
    </div>
  );
};

interface IntegrationRowProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  isLast?: boolean;
  onClick?: () => void;
  /** Padrão visual do botão Configurar (Emerald-600) */
  buttonClassName?: string;
}

const IntegrationRow = ({
  icon,
  title,
  description,
  isLast,
  onClick,
  buttonClassName = 'bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg px-6 py-2 shadow-md transition-colors',
}: IntegrationRowProps) => {
  const actionable = typeof onClick === 'function';
  return (
    <div
      className={`p-6 sm:p-8 flex flex-col lg:flex-row lg:items-start gap-6 lg:gap-8 ${
        !isLast ? 'border-b border-slate-100' : ''
      } hover:bg-slate-50 transition-colors`}
    >
      <div className="w-full lg:w-32 flex-shrink-0 flex items-center justify-center lg:justify-start pt-0 lg:pt-2">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="text-lg font-bold text-slate-700 mb-2">{title}</h3>
        <p className="text-sm text-slate-500 leading-relaxed max-w-4xl">
          {description}
        </p>
      </div>
      <div className="flex-shrink-0 lg:pt-2 lg:pl-4 flex justify-start lg:justify-end">
        <button
          type="button"
          disabled={!actionable}
          onClick={onClick}
          className={`${buttonClassName} ${
            !actionable ? 'opacity-50 cursor-not-allowed hover:bg-emerald-600' : ''
          }`}
        >
          Configurar
        </button>
      </div>
    </div>
  );
};

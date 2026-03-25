//go:build ignore

// Referência para implementar POST /v1/message/sendPix/:instanceId no conector WhatsMiau (whatsmeow).
// Não compila no CRM — copie para o repositório do conector.
//
// ## Regras críticas (PIX payment_info)
// 1) waProto.Message SOMENTE com InteractiveMessage — NUNCA FutureProofMessage nem DocumentWithCaptionMessage.
// 2) Nó biz PLANO: Tag "biz", Attrs apenas native_flow_name = "payment_info"
// 3) NativeFlowButton.Name = "payment_info" (igual ao fluxo)
// 4) ButtonParamsJSON: total_amount.value = centavos; offset = 100 (BRL)
// 5) pix_static_code.key_type em MAIÚSCULAS (ex.: "CPF")
//
// O body HTTP do Nest inclui: buttonParamsJson (objeto), nativeFlowButtonName, waHints.additionalNodes, waHints.noFutureProofWrapper, etc.

package main

/*
import (
	"encoding/json"
	"fmt"

	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/binary/waBinary"
	"go.mau.fi/whatsmeow/types"
	"google.golang.org/protobuf/proto"

	"go.mau.fi/whatsmeow/binary/proto/waCommon"
	"go.mau.fi/whatsmeow/binary/proto/waE2E"
)

// HandleSendPix monta a mensagem nativa de cobrança PIX.
func HandleSendPix(client *whatsmeow.Client, jid types.JID, buttonParamsJSON []byte, nativeFlowButtonName string) error {
	// 1) Validar nome do botão (deve ser "payment_info" para PIX padrão)
	if nativeFlowButtonName == "" {
		nativeFlowButtonName = "payment_info"
	}

	// 2) Nó biz PLANO — não aninhar como em listas/botões comuns
	extraNodes := []waBinary.Node{{
		Tag:   "biz",
		Attrs: waBinary.Attrs{"native_flow_name": "payment_info"},
	}}

	// 3) NativeFlowMessage: um botão com Name = payment_info e ParamsJSON = payload do Nest
	nfm := &waE2E.NativeFlowMessage{
		Buttons: []*waE2E.NativeFlowMessage_NativeFlowButton{
			{
				Name:         proto.String(nativeFlowButtonName),
				ButtonParams: proto.String(string(buttonParamsJSON)),
			},
		},
		MessageVersion: proto.Int32(1),
	}

	interactive := &waE2E.InteractiveMessage{
		Body: &waE2E.InteractiveMessage_Body{
			Text: proto.String(" "), // ou título amigável; WA exige corpo não vazio em alguns fluxos
		},
		NativeFlowMessage: nfm,
	}

	// 4) Mensagem direta — SEM FutureProof / DocumentWithCaption
	msg := &waE2E.Message{
		InteractiveMessage: interactive,
	}

	// 5) Enviar com nós extras (biz) — API exata depende da sua versão do whatsmeow
	_, err := client.SendMessage(context.Background(), jid, &whatsmeow.SendRequestExtra{
		// Pseudo: anexar extraNodes ao stanza conforme a API do seu fork (SendMessageExtra / AdditionalNodes).
	}, msg)
	_ = extraNodes
	_ = err
	return fmt.Errorf("adaptar SendMessage ao seu whatsmeow: anexar extraNodes ao envio")
}
*/

func main() {}

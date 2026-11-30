# ICED SKINS — site para a Vercel

Site da loja com **catálogo completo de itens do CS2** (skins, facas, luvas, agentes, stickers, pins, charms e patches), com busca, filtros e imagens.
Os dados vêm da CSGO-API (gratuita) e as imagens vêm da CDN da Steam. Você não precisa baixar imagem por imagem.

## Como publicar (5 minutos)

1. Crie um repositório no GitHub e envie esta pasta inteira (`public`, `scripts`, `package.json`, `vercel.json`).
2. Em vercel.com, clique em **Add New → Project**, escolha o repositório e clique em **Deploy**.
   Não precisa mudar nada: o `vercel.json` já define a pasta `public` e o comando que atualiza o catálogo.
3. Depois, em **Settings → Domains**, ligue o seu domínio.

Alternativa sem GitHub: com o Node instalado, rode `npx vercel` dentro desta pasta.

## Preços e estoque (arquivo `public/data/store.json`)

O catálogo mostra "Consultar preço" para todos os itens. Os itens que você tem à venda entram nesse arquivo:

```json
{
  "whatsapp": "5521996282524",
  "discord": "https://discord.gg/SEU-CONVITE",
  "items": {
    "AK-47 | Redline": { "price": 189.90, "old": 259.90, "promo": true },
    "★ Karambit | Doppler": { "price": 3890 }
  }
}
```

- A chave é o nome **exatamente como aparece no catálogo** (facas começam com ★).
- `price` é o seu preço em reais. Com `old` (preço antigo) aparece o selo de desconto automaticamente.
- `promo: true` coloca o item em "Promoções da Semana" na página inicial. Sem nenhum item marcado, a página inicial mostra uma seleção que muda toda semana.
- Itens com preço aparecem primeiro no catálogo e no filtro "Disponíveis".
- Cada card tem um botão que abre o WhatsApp já com o nome do item.
- `whatsapp` e `discord` valem para o site inteiro.

Depois de editar o arquivo, é só enviar para o GitHub: a Vercel publica sozinha.

## Atualizar o catálogo (novas skins e caixas)

A cada deploy, o comando `node scripts/build-catalog.mjs` baixa a lista atualizada. Para forçar, clique em **Redeploy** na Vercel.
Se a internet falhar durante o deploy, o site usa os dados que já estão na pasta `public/data`.

## Observações

- A definição de **High Tier** está em `isHigh` no `public/index.html` (hoje: facas, luvas e itens Contraband).
- As imagens são carregadas direto da CDN da Steam. Para um site com muito tráfego, vale copiá-las para um armazenamento seu.
- Os dados vêm de um projeto não oficial. Vale conferir de vez em quando se continua no ar.

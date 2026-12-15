# Guarda Tudo

App de itens com até 4 fotos cada, rodando num servidor local no seu celular (Termux).
Dados e fotos ficam no celular; backup automático no Google Drive via rclone.
Exporta PDF (com fotos), Excel, CSV e JSON.

## 1. Copiar para o Termux
Pelo GitHub (depois de subir esta pasta para um repositório seu):

    pkg install git
    git clone https://github.com/SEU_USUARIO/guardatudo
    cd guardatudo

## 2. Instalar

    ./instalar.sh

## 3. Ligar o Google Drive (só uma vez)

    rclone config

- `n` (novo remoto) → nome: **gdrive**
- tipo: **drive** (Google Drive)
- client_id e client_secret: deixe em branco (Enter)
- scope: **1** (acesso total)
- deixe o resto no padrão (Enter)
- "Use auto config?" → **y** → o navegador abre, entre na sua conta Google e autorize
- "Shared Drive?" → **n** → confirme com **y** e saia com **q**

Teste: `rclone lsd gdrive:`

## 4. Usar

    ./iniciar.sh

Abra no Chrome: **http://localhost:8080**
Dica: menu do Chrome → "Adicionar à tela inicial" para virar ícone de app.

## Como o backup funciona
- 1 minuto depois de qualquer alteração, e a cada 6 horas, o servidor envia a pasta `dados/` para **Google Drive › GuardaTudo › atual**.
- O que você apagar vai para **GuardaTudo › lixeira › data** (nada se perde).
- Botão "⋯ Exportar → Fazer backup agora" força na hora.
- Para restaurar num celular novo: `rclone copy gdrive:GuardaTudo/atual dados`

## Opções
- Outra porta: `PORT=3000 ./iniciar.sh`
- Abrir em outros aparelhos do Wi-Fi: `HOST=0.0.0.0 ./iniciar.sh` (qualquer um na rede poderá ver seus itens)
- Outra pasta no Drive: `GT_REMOTO=gdrive:MinhaPasta ./iniciar.sh`

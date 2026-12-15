#!/data/data/com.termux/files/usr/bin/bash
# Instala tudo que o Guarda Tudo precisa no Termux
set -e
pkg update -y
pkg install -y nodejs rclone
chmod +x iniciar.sh
# inicia sozinho quando o celular liga (precisa do app Termux:Boot)
mkdir -p ~/.termux/boot
printf '#!/data/data/com.termux/files/usr/bin/bash\n%s/iniciar.sh\n' "$(pwd)" > ~/.termux/boot/guardatudo.sh
chmod +x ~/.termux/boot/guardatudo.sh
echo
echo "Pronto! Agora configure o Google Drive com:  rclone config"
echo "(veja o passo 3 do LEIAME.md). Depois rode:  ./iniciar.sh"

#!/bin/bash
# Empacota a pasta linux-unpacked do electron-builder em AppImage e .tar.gz. Corre em Linux (ou WSL).
# Uso: tools/linux.sh <linux-unpacked> <icone.png> <runtime AppImage x64> <versão> <pasta de saída>
set -e; W=$(mktemp -d); trap 'rm -rf "$W"' EXIT; N="Marmorista-$4-Linux"; mkdir -p "$5"
cp -r "$1" "$W/$N"; D="$W/$N"; find "$D" -type d -exec chmod 755 {} +; find "$D" -type f -exec chmod 644 {} +; chmod 755 "$D"/{marmorista,chrome_crashpad_handler,chrome-sandbox} "$D"/*.so*
cp "$2" "$D/marmorista.png"
cat > "$D/jogar.sh" <<'X'
#!/bin/bash
# Alguns sistemas (Ubuntu 24.04 em diante) bloqueiam a área isolada do Chromium. Só nesses o jogo abre sem ela; continua sem acesso à internet.
A=$(dirname "$(readlink -f "$0")"); S=; unshare -Ur true 2>/dev/null || S=--no-sandbox; [ "$(id -u)" = 0 ] && S=--no-sandbox
exec "$A/marmorista" $S "$@"
X
chmod 755 "$D/jogar.sh"; tar -C "$W" --owner=0 --group=0 -czf "$5/$N.tar.gz" "$N"
ln -s jogar.sh "$D/AppRun"; ln -s marmorista.png "$D/.DirIcon"
printf '[Desktop Entry]\nType=Application\nName=Simulador de Marmorista\nComment=Jogo de marmoraria em 3D\nExec=AppRun\nIcon=marmorista\nCategories=Game;ArcadeGame;\nStartupWMClass=marmorista\nX-AppImage-Version=%s\n' "$4" > "$D/marmorista.desktop"
mksquashfs "$D" "$W/s" -root-owned -noappend -no-progress -quiet -comp xz; cat "$3" "$W/s" > "$5/$N.AppImage"; chmod 755 "$5/$N.AppImage"; ls -la "$5"

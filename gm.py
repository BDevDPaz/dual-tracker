#cd ~/all_Tracks/all_Tracks/in_shift/dual-tracker
git checkout -b feat/fase4-2-soporte-legal
unzip -o ~/storage/shared/Download/dual-tracker-fase4-2-soporte-legal.zip
NODE_OPTIONS="--max-old-space-size=2048" npm run gm && NODE_OPTIONS="--max-old-space-size=2048" npx jest --runInBand --watchman=false support.test.ts disclosureB2.test.tsx
#
git add -A
git commit -m "feat(ui): Fase 4.2 alinear Soporte y Legal con GroupedCard, DetailRow y tokens"
git push -u origin feat/fase4-2-soporte-legal
gh pr create --base main --head feat/fase4-2-soporte-legal --title "feat(ui): Fase 4.2 alinear Soporte y Legal" --body "Agrupa manual, guías y acciones en Soporte y enlaces en Legal con GroupedCard + DetailRow, y unifica contraste/radio de DisclosureContent." && gh pr merge feat/fase4-2-soporte-legal --squash --delete-branch && git checkout main && git pull origin main


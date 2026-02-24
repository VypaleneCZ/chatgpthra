# Battle Royale 3D prototype (web + mobil)

Základní 3D hra ve stylu Battle Royale pro prohlížeč i mobilní dotykové ovládání.

## Co je implementováno

- 3D aréna + svět s překážkami (kameny, stromy) a stylizovaným nasvícením
- spawn hráče se základní zbraní + loot zbraní ze země
- 5min kolo (300 s), 4 vlny událostí
- zmenšující se bojová zóna s progresivním damage mimo zónu
- AI NPC soupeři se stíháním, strafem, útokem a penalizací mimo zónu
- náhodné wave eventy (bouře/mlha/speed buff/supply event)
- náhodný airdrop s legendární palnou zbraní
- skill systém 1–4 (dash/heal/shockwave/focus)
- skóre + alive counter + podpora Victory Royale stavu
- ovládání desktop: `WASD + myš + 1/2/3/4`
- ovládání mobil: dotykové pady + tlačítka skillů

## Spuštění

Stačí jednoduchý statický server, např.:

```bash
python3 -m http.server 8080
```

Pak otevři:

- desktop: `http://localhost:8080`
- mobil: stejná adresa přes LAN IP vývojového stroje

## Poznámka

Příloha se vzorem/charaktery v repozitáři nebyla dostupná, proto je hra připravená jako funkční prototyp, do kterého lze dosadit konkrétní modely a assety.

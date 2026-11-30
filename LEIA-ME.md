# Zalli · prévia instalável

App web instalável (PWA) com as três abas: Minha Garagem, Postos e Zalli Club. O mesmo código vai para a App Store e a Play Store depois, dentro de uma casca nativa (Capacitor).

## Instalar no iPhone
1. Abra o link no **Safari**.
2. Toque em **Compartilhar** (quadrado com a seta) e depois em **Adicionar à Tela de Início**.
3. Abra pelo ícone do Zalli. Quando ele pedir a localização, toque em **Permitir**.

## Instalar no Android
1. Abra o link no **Chrome**.
2. Toque em **Instalar app** (ou no menu ⋮ › **Adicionar à tela inicial**).

## O que funciona
- **Postos:** mapa cinza real, sua localização, filtros de combustível e raio (2, 5 e 10 km), ordenação, menor preço, lista com preço e idade ("ANP · há 6 dias"). Preço com 8 a 30 dias aparece tracejado como "último preço"; mais de 30 dias, "sem preço". Posto que não vende o combustível não aparece.
- **Minha Garagem:** cadastro do carro pela Tabela FIPE, hodômetro, consumo medido de tanque cheio a tanque cheio, registro de abastecimento com conferência de valores absurdos e leitura do QR Code da nota fiscal (NFC-e), que identifica o posto pelo CNPJ.
- **Zalli Club:** planos e benefícios; Etanol × Gasolina com o seu consumo real e os preços reais perto de você; alerta de queda com um caso real da ANP; simulador de retorno.
- **Sem internet:** abre e mostra os últimos preços salvos (o mapa precisa de internet).

## O que é limitado nesta prévia
- Preços: só a ANP (amostra semanal, ~20 postos com preço) e os abastecimentos que você registra.
- Dados do usuário ficam só no celular (sem conta). "Avisar-me" salva o pedido, mas a notificação só existe na versão das lojas.
- Assinatura do clube não cobra nada. Planos, preços e cashback são exemplos do design.
- O QR Code da nota traz o posto e o mês; litros e valor você confere no cupom (ou no link da Fazenda que o app abre).

## Atualizar os preços
Na pasta `Zali`: `node zalli-base/importar_anp.js anp-brutos/<data>`, depois `node zalli-base/gerar_dados_app.js`, e publicar a pasta `app` de novo.

## Testes
Na pasta `app`: `node --test "testes/*.test.js"`.

## Serviços usados (custo zero)
- Mapa: OpenFreeMap (grátis, sem chave, uso comercial permitido) © OpenMapTiles, dados © OpenStreetMap.
- FIPE: API pública parallelum (500 consultas por dia por aparelho, sem chave).
- Hospedagem: GitHub Pages (grátis).
- Bibliotecas dentro do app: MapLibre GL JS 4.7.1 (licença BSD-3) e jsQR 1.4.0 (licença Apache 2.0).

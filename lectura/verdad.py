# Lo que dice cada hoja, leido a mano. "." vacio, "T" dos cifras en un casillero, "X" tachado. No es un conteo real.
import json
geo={1:json.load(open('datos/geo-v1.json')),2:json.load(open('datos/geo-v2.json'))}
V={'a1':(1,0,{'IPA':'..2','Session IPA':'..4','Mexican Lager':'..3','Amber':'..2','Stout':'..4','Sprite Grande':'... ..1','Coca Cola':'.33 .45','Coca Zero':'..6 .15','Coca grande':'..0 ..1','Sprite':'..3 .25','Fanta':'.12 .15','Tónica':'..8 ..0','Soda':'.XX ..8','Agua sin gas':'.33 .25','Agua con gas':'.93 .12','Heineken sin alcohol':'..0 .12','Heineken':'.33 .35','Levité naranja':'..8 .30','Levité manzana':'..9 ..1','Levité pomelo':'..0 ..6','Levité pera':'..3 ..8','Levité pomelo rosado':'..5 ..9','Speed':'..0 ..4'}),
'a2':(1,1,{'Santa Julia Chenin Dulce':'... ..3','Alma Mora':'... ..9','Luigi Bosca':'..4 ...','Cosecha tardía blanco':'... .12','Cosecha tardía rosado':'... .25','Ramazzoti':'XXX XXX','Café x KG':'... 8..','Leche':'.15 ...','Chocolates':'.63 ...'}),
'b1':(2,0,{'IPA':'..3','Session IPA':'..3','Mexican Lager':'..6','Amber':'..6','Stout':'..9','Red Ipa':'..7','Honey':'..8','Barley Wine':'.29','Sprite Grande':'..7 .13','Coca Cola':'..2 .T.','Coca Zero':'..9 ..9','Coca grande':'..T .8.','Sprite':'..2 ..7','Fanta':'..3 .6.','Tónica':'..4 ..5','Soda':'..5 .10','Agua sin gas':'..T ...','Heineken sin alcohol':'... ..2','Heineken':'... .2.','Levité naranja':'..2 .2.','Levité manzana':'... 200','Levité pomelo':'... .29','Levité pera':'... ..2','Levité pomelo rosado':'..9 ...'}),
'b2':(2,1,{'Santa Julia Chenin Dulce':'..2 .11','Alma Mora':'..3 .13','Luigi Bosca':'..7 .70','Cosecha tardía blanco':'..1 .10','Cosecha tardía rosado':'... ..1','Chivas Regal Mizunara':'... ..1','Jony Walker Black':'... ..0','Chivas 18':'... ..1','Jony Walker Red':'... ..0','Campari':'... .33','Aperol':'... ..6','Cinzano rosso':'... ..6','Cinzano bianco':'... ..7','Punt e mes':'... ..7','Bulldog':'... ..1','Beefeater':'... ..0','Gin Blu':'... .27','Absolut':'... .33','Sernova clásico':'... .23','Sernova ananá':'... .45','Sernova maracuyá':'... ..9','Ron blanco':'... ..9','Ron dorado':'... ..4','Malibú':'... ..4','Fernet Branca':'... ..4','Fernet de menta':'... ..6','Tía María':'... ..6','Holdmoser':'..1 ..2','Velho Barreiro':'..1 ..3','Ramazzoti':'..1 ..4','Merle':'..1 ..5','Jameson':'..1 ..6','Red label':'..3 ..7','Black label':'..4 ..8','Café x KG':'..8 ...','Leche':'..8 ...','Chocolates':'..8 ...','Frutilla':'..9 .','Frutos rojos':'..2 .','Menta':'..1 M','Ananá':'..1','Durazno':'..3','Naranja':'..4 M','Limón':'... D','Azúcar':'... M','Bolsa sutil':'... D','Sorbetes':'M . .','Vasos descartables':'..3'})}
out={}
for k,(v,p,t) in V.items():
    filas=geo[v][p]['filas']; n={f['nombre'] for f in filas}; assert set(t)<=n,(k,set(t)-n)
    out[k]={'geo':v,'pagina':p,'filas':[]}
    for f in filas:
        g=t.get(f['nombre'],' '.join('.'*len(x['cajas']) for x in f['grupos'])).split()
        assert [len(x) for x in g]==[len(x['cajas']) for x in f['grupos']],(k,f['nombre'],g)
        out[k]['filas'].append({'nombre':f['nombre'],'verdad':g})
json.dump(out,open('datos/verdad.json','w'),ensure_ascii=False)
s=''.join(''.join(f['verdad']) for x in out.values() for f in x['filas']); print(len(s),{c:s.count(c) for c in sorted(set(s))})

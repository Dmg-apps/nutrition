# Ampliación (dic. 2026) con la tabla Ciqual de Anses (Licence Ouverte / Etalab 2.0, uso comercial
# permitido citando la fuente). Alimentos habituales en España que no estaban en el catálogo USDA.
# Formato: (código Ciqual, nombre, categoría, alérgenos UE, origen forzado o None).
# El comentario es el nombre oficial en Ciqual para poder auditar el mapeo.
# Alérgenos: criterio conservador; en platos preparados se marcan los de la receta típica.
FOODS_CIQUAL = [
    # Embutidos y carnes curadas
    ('28845', 'Jamón serrano', 'carnes', [], None),  # Jambon sec Serrano
    ('28812', 'Jamón curado (paleta / reserva)', 'carnes', [], None),  # Jambon sec
    ('30316', 'Chorizo curado (tipo vela / sarta)', 'carnes', ['leche', 'soja', 'sulfitos'], None),  # Chorizo supérieur, doux ou fort, type saucisse sèche
    ('30317', 'Chorizo en lonchas', 'carnes', ['leche', 'soja', 'sulfitos'], None),  # Chorizo supérieur, doux ou fort, type charcuterie en tranches
    ('30301', 'Fuet / salchichón de cerdo', 'carnes', ['leche', 'sulfitos'], None),  # Saucisson sec pur porc
    ('30314', 'Salchichón bajo en grasa', 'carnes', ['leche', 'sulfitos'], None),  # Saucisson sec allégé en matière grasse
    ('8703', 'Morcilla (cruda, tipo boudin noir)', 'carnes', ['gluten', 'leche'], None),  # Boudin noir, à cuire
    ('8704', 'Morcilla (a la plancha, tipo boudin noir)', 'carnes', ['gluten', 'leche'], None),  # Boudin noir, grillé/poêlé
    ('8111', 'Magret de pato ahumado', 'carnes', [], None),  # Canard, magret fumé
    # Carnes cocinadas
    ('36006', 'Muslo de pollo asado (sin piel)', 'carnes', [], None),  # Poulet, cuisse, viande rôtie/cuite au four
    ('36004', 'Muslo de pollo asado (con piel)', 'carnes', [], None),  # Poulet, cuisse, viande et peau rôtie/cuite au four
    ('36308', 'Filete de pavo asado', 'carnes', [], None),  # Dinde, escalope rôtie/cuite au four
    ('6200', 'Filete de ternera a la plancha', 'carnes', [], None),  # Boeuf, steak ou bifteck grillé/poêlé
    ('6110', 'Entrecot de ternera a la plancha', 'carnes', [], None),  # Boeuf, faux-filet grillé/poêlé
    ('6253', 'Hamburguesa de ternera 10 % grasa (cocinada)', 'carnes', [], None),  # Boeuf, steak haché 10% MG cuit
    ('6251', 'Hamburguesa de ternera 5 % grasa (cocinada)', 'carnes', [], None),  # Boeuf, steak haché 5% MG cuit
    ('28203', 'Solomillo de cerdo (cocinado)', 'carnes', [], None),  # Porc, filet mignon cuit
    ('28101', 'Chuleta de cerdo a la plancha', 'carnes', [], None),  # Porc, côte grillée/poêlée
    ('28202', 'Lomo de cerdo asado', 'carnes', [], None),  # Porc, filet maigre, en rôti, cuit
    ('21524', 'Chuletas de cordero a la plancha', 'carnes', [], None),  # Agneau, côte ou côtelette, grillée/poêlée (aliment moyen)
    ('21503', 'Pierna de cordero asada', 'carnes', [], None),  # Agneau, gigot rôti/cuit au four
    ('34002', 'Conejo (cocinado)', 'carnes', [], None),  # Lapin, viande cuite
    ('36205', 'Magret de pato a la plancha', 'carnes', [], None),  # Canard, magret grillé/poêlé
    ('36102', 'Codorniz (cocinada)', 'carnes', [], None),  # Caille, viande et peau cuites
    # Pescados y mariscos
    ('26120', 'Merluza (cocinada)', 'pescados', ['pescado'], None),  # Merlu, cuit à l'étouffée
    ('26048', 'Merluza congelada (filete, crudo)', 'pescados', ['pescado'], None),  # Merlu, filet, surgelé, cru
    ('26098', 'Bacalao salado (seco)', 'pescados', ['pescado'], None),  # Morue, salée, sèche
    ('26024', 'Bacalao desalado (cocido)', 'pescados', ['pescado'], None),  # Morue, salée, bouillie/cuite à l'eau
    ('26025', 'Bacalao fresco al vapor', 'pescados', ['pescado'], None),  # Cabillaud, cuit à la vapeur
    ('26065', 'Sardina (cruda)', 'pescados', ['pescado'], None),  # Sardine, crue
    ('26136', 'Sardina a la plancha', 'pescados', ['pescado'], None),  # Sardine, grillée/poêlée
    ('26035', 'Sardinas en tomate (lata, escurridas)', 'pescados', ['pescado'], None),  # Sardine, sauce tomate, appertisée, égouttée
    ('26700', 'Boquerones en vinagre / marinados', 'pescados', ['pescado', 'sulfitos'], None),  # Anchois, filets, marinés, semi-conserve, égouttés (aliment moyen)
    ('26088', 'Dorada de piscifactoría (cruda)', 'pescados', ['pescado'], None),  # Dorade royale ou daurade ou vraie daurade, élevage, crue
    ('27031', 'Dorada al horno', 'pescados', ['pescado'], None),  # Dorade royale ou daurade ou vraie daurade, rôtie/cuite au four
    ('26206', 'Lubina de piscifactoría (cruda)', 'pescados', ['pescado'], None),  # Bar commun ou loup (Méditerranée), élevage, cru
    ('27030', 'Lubina al horno', 'pescados', ['pescado'], None),  # Bar commun ou loup, rôti/cuit au four
    ('26134', 'Carbonero / palometa (crudo)', 'pescados', ['pescado'], None),  # Lieu noir, cru
    ('26015', 'Carbonero (cocinado)', 'pescados', ['pescado'], None),  # Lieu noir, cuit
    ('26038', 'Salmón al vapor', 'pescados', ['pescado'], None),  # Saumon, cuit à la vapeur
    ('26230', 'Salmón al horno', 'pescados', ['pescado'], None),  # Saumon, élevage, rôti/cuit au four
    ('26041', 'Atún a la plancha / al horno', 'pescados', ['pescado'], None),  # Thon, rôti/cuit au four
    ('26019', 'Caballa al horno', 'pescados', ['pescado'], None),  # Maquereau, rôti/cuit au four
    ('26123', 'Caballa en lata al natural (escurrida)', 'pescados', ['pescado'], None),  # Maquereau, filet (grillé ou non), au naturel, appertisé, égoutté
    ('10007', 'Gambas cocidas', 'pescados', ['crustaceos'], None),  # Crevette, cuite
    ('10086', 'Gambas peladas cocidas (refrigeradas)', 'pescados', ['crustaceos'], None),  # Crevettes, décortiquées, cuites, réfrigérées, préemballées
    ('10024', 'Cigala (cruda)', 'pescados', ['crustaceos'], None),  # Langoustine, crue
    ('10044', 'Cigala cocida', 'pescados', ['crustaceos'], None),  # Langoustine, bouillie/cuite à l'eau
    ('10013', 'Mejillones cocidos', 'pescados', ['moluscos'], None),  # Moule, bouillie/cuite à l'eau
    ('10027', 'Almejas cocidas', 'pescados', ['moluscos'], None),  # Clam, praire ou palourde, bouilli/cuit à l'eau
    ('10034', 'Berberechos cocidos', 'pescados', ['moluscos'], None),  # Coque, cuite
    ('10037', 'Calamar cocido', 'pescados', ['moluscos'], None),  # Calmar ou calamar ou encornet, bouilli/cuit à l'eau
    ('10084', 'Calamar a la plancha / salteado', 'pescados', ['moluscos'], None),  # Calmar ou calamar ou encornet, frit ou poêlé avec matière grasse
    ('10002', 'Calamares a la romana', 'pescados', ['moluscos', 'gluten', 'huevo'], None),  # Calmar ... à la romaine (beignet), préemballé
    ('10079', 'Pulpo cocido', 'pescados', ['moluscos'], None),  # Poulpe, cuit
    ('26028', 'Varitas / croquetas de pescado empanadas', 'pescados', ['pescado', 'gluten', 'leche', 'huevo'], None),  # Nuggets ou croquette panée de poisson, préemballé
    # Huevos cocinados
    ('22011', 'Huevo escalfado', 'huevos', ['huevo'], None),  # Oeuf poché
    ('22505', 'Huevo a la plancha (sin aceite)', 'huevos', ['huevo'], None),  # Oeuf au plat, sans matière grasse
    ('22502', 'Huevos revueltos', 'huevos', ['huevo', 'leche'], None),  # Oeuf brouillé, avec matière grasse
    ('22510', 'Tortilla de patatas con cebolla (envasada)', 'huevos', ['huevo'], None),  # Tortilla espagnole aux oignons, préemballée
    # Lácteos
    ('12747', 'Queso de oveja semicurado (tipo manchego)', 'lacteos', ['leche'], None),  # Fromage de brebis à pâte pressée non cuite des Pyrénées
    ('12500', 'Queso roquefort', 'lacteos', ['leche'], None),  # Roquefort (fromage de brebis)
    ('19639', 'Queso fresco batido 0 % (tipo burgos batido)', 'lacteos', ['leche'], None),  # Faisselle, 0% MG
    ('19641', 'Queso fresco (tipo burgos)', 'lacteos', ['leche'], None),  # Faisselle, 6% MG environ
    ('19644', 'Queso fresco batido natural 0 %', 'lacteos', ['leche'], None),  # Fromage blanc, nature, 0% MG
    ('19646', 'Queso fresco batido natural 2-3 %', 'lacteos', ['leche'], None),  # Fromage blanc, nature, 2-3% MG
    ('19663', 'Petit suisse natural 0 %', 'lacteos', ['leche'], None),  # Fromage frais type petit suisse, nature, 0% MG
    ('19554', 'Yogur de oveja natural', 'lacteos', ['leche'], None),  # Yaourt au lait de brebis, nature, 3% MG environ
    ('19550', 'Yogur griego de oveja', 'lacteos', ['leche'], None),  # Yaourt à la grecque nature, au lait de brebis
    ('19250', 'Leche de oveja entera', 'lacteos', ['leche'], None),  # Lait de brebis, entier
    ('19060', 'Leche semidesnatada sin lactosa', 'lacteos', ['leche'], None),  # Lait demi-écrémé ..., UHT, à teneur réduite en lactose
    ('39212', 'Arroz con leche', 'lacteos', ['leche'], None),  # Riz au lait vanille, cannelle ou nature, rayon frais
    ('39213', 'Crema catalana / crème brûlée', 'lacteos', ['leche', 'huevo'], None),  # Crème brûlée, rayon frais
    ('39200', 'Natillas de chocolate', 'lacteos', ['leche', 'soja'], None),  # Crème dessert au chocolat, rayon frais
    ('31040', 'Dulce de leche', 'azucares', ['leche'], None),  # Confiture de lait
    # Cereales, pan y derivados
    ('7100', 'Pan de pueblo / payés', 'cereales', ['gluten'], None),  # Pain de campagne
    ('7200', 'Pan de molde blanco', 'cereales', ['gluten', 'leche', 'soja'], None),  # Pain de mie blanc, préemballé
    ('7111', 'Pan de molde integral', 'cereales', ['gluten', 'soja'], None),  # Pain de mie complet, préemballé
    ('7130', 'Pan sin gluten', 'cereales', ['huevo'], None),  # Pain sans gluten, préemballé
    ('7300', 'Biscotes', 'cereales', ['gluten'], None),  # Biscotte classique
    ('7340', 'Biscotes integrales', 'cereales', ['gluten'], None),  # Biscotte au blé complet
    ('7402', 'Pan tostado integral (rebanadas)', 'cereales', ['gluten'], None),  # Pain grillé au blé complet, tranches, préemballé
    ('9125', 'Arroz basmati cocido', 'cereales', [], None),  # Riz basmati, cuit, sans sel ajouté
    ('9874', 'Pasta sin gluten (cruda)', 'cereales', [], None),  # Pâtes sèches, sans gluten, crues
    ('9824', 'Pasta sin gluten (cocida)', 'cereales', [], None),  # Pâtes sèches, sans gluten, cuites, sans sel ajouté
    ('9876', 'Pasta de lenteja roja (cocida)', 'legumbres', [], None),  # Pâtes sèches, sans gluten (à base de lentilles corail), cuites
    ('9816', 'Pasta fresca al huevo (cocida)', 'cereales', ['gluten', 'huevo'], None),  # Pâtes fraîches, aux oeufs, cuites, sans sel ajouté
    ('9685', 'Cuscús integral cocido', 'cereales', ['gluten'], None),  # Semoule ou graine de couscous complète, cuite
    ('9615', 'Polenta cocida', 'cereales', [], None),  # Polenta ou semoule de maïs, cuite, sans sel ajouté
    ('24632', 'Magdalenas', 'azucares', ['gluten', 'huevo', 'leche'], None),  # Madeleine ordinaire, préemballée
    ('24018', 'Galletas sin gluten', 'azucares', ['leche', 'huevo'], None),  # Biscuit sec sans gluten, petit beurre
    ('31127', 'Turrón blando', 'azucares', ['frutos_cascara', 'huevo'], None),  # Nougat tendre
    ('23880', 'Rosquilla / dónut', 'azucares', ['gluten', 'huevo', 'leche', 'soja'], None),  # Beignet ou donut rond moelleux, saupoudré de sucre
    # Legumbres y patata cocinadas
    ('20589', 'Lentejas rojas cocidas', 'legumbres', [], None),  # Lentille corail, bouillie/cuite à l'eau
    ('4040', 'Puré de patata con leche y mantequilla', 'tuberculos', ['leche'], None),  # Purée de pomme de terre, avec lait et beurre, salée
    ('4049', 'Croquetas de patata congeladas', 'tuberculos', ['gluten'], None),  # Croquette de pomme de terre, surgelée, à cuire
    # Verduras cocinadas y frescas
    ('20172', 'Tomate cherry', 'verduras', [], None),  # Tomate cerise, crue
    ('20002', 'Berenjena cocinada', 'verduras', [], None),  # Aubergine, cuite
    ('20300', 'Berenjena asada', 'verduras', [], None),  # Aubergine, chair et peau, rôtie/cuite au four
    ('20021', 'Calabacín cocinado', 'verduras', [], None),  # Courgette, chair et peau, cuite
    ('20313', 'Calabacín asado', 'verduras', [], None),  # Courgette, chair et peau, rôtie/cuite au four
    ('19999', 'Pimiento cocinado', 'verduras', [], None),  # Poivron, vert, jaune ou rouge, cuit (aliment moyen)
    ('25018', 'Pisto / ratatouille', 'verduras', [], None),  # Ratatouille cuisinée, préemballée
    ('20266', 'Verduras para pisto congeladas', 'verduras', [], None),  # Légumes pour ratatouille, surgelés
    ('13147', 'Aceitunas rellenas (de anchoa)', 'verduras', ['pescado'], None),  # Olives vertes, fourrées ou farcies (anchois, poivrons, etc.)
    # Frutas
    ('13010', 'Membrillo (fruta cruda)', 'frutas', [], None),  # Coing, cru
    ('13063', 'Higo chumbo', 'frutas', [], None),  # Figue de Barbarie
    ('13564', 'Níspero (fresco)', 'frutas', [], None),  # Nèfle du Japon, chair et peau, sans noyau, crue
    ('13066', 'Caqui / kaki', 'frutas', [], None),  # Kaki, chair et peau, cru
    ('13018', 'Granada (granos)', 'frutas', [], None),  # Grenade, chair sans peau, avec pépins, crue
    ('13016', 'Fruta de la pasión', 'frutas', [], None),  # Fruit de la passion ou maracudja
    ('30995', 'Mermelada de fresa baja en azúcar', 'azucares', [], None),  # Confiture de fraise, allégée en sucres
    ('31039', 'Mermelada de naranja', 'azucares', [], None),  # Marmelade d'orange ou confiture d'orange
    # Frutos secos y semillas
    ('15045', 'Pipas de girasol tostadas con sal', 'frutos_secos', [], None),  # Tournesol, graine, grillé, salé
    # Proteína vegetal
    ('20912', 'Tofu ahumado', 'proteina_vegetal', ['soja'], None),  # Tofu fumé, préemballé
    ('25598', 'Seitán', 'proteina_vegetal', ['gluten', 'soja'], None),  # Seitan, préemballé
    ('25227', 'Nuggets vegetales de soja y trigo', 'proteina_vegetal', ['soja', 'gluten'], None),  # Nuggets ou croquette panée de soja et blé (véganes)
    # Bebidas vegetales
    ('18899', 'Bebida de avena sin azúcar', 'bebidas_vegetales', ['gluten'], None),  # Boisson à l'avoine, nature, sans sucres ajoutés, non enrichie
    # Bebidas
    ('5030', 'Cerveza sin alcohol', 'bebidas', ['gluten'], None),  # Bière sans alcool (<1,2° alcool) et sans sucres ajoutés
    ('5207', 'Cava / vino espumoso', 'bebidas', ['sulfitos'], None),  # Champagne
    ('1017', 'Sangría casera', 'bebidas', ['sulfitos'], None),  # Sangria, faite maison
    ('18352', 'Bebida energética azucarada', 'bebidas', [], None),  # Boisson énergisante, sucrée
    ('2017', 'Zumo de granada', 'bebidas', [], None),  # Jus de grenade, pur jus
    # Platos preparados típicos
    ('25242', 'Paella mixta casera (pollo, marisco, chorizo, pescado)', 'otros', ['crustaceos', 'moluscos', 'pescado'], 'carne'),  # Paëlla (poulet fruit de mer, chorizo, colin), fait maison
    ('25967', 'Gazpacho (envasado)', 'verduras', ['gluten'], None),  # Soupe froide type gaspacho ou gazpacho, préemballée
    ('25903', 'Crema / sopa de verduras', 'verduras', ['leche', 'apio'], None),  # Soupe aux légumes variés, préemballée à réchauffer
    ('25947', 'Caldo de pollo (de pastilla, preparado)', 'condimentos', ['apio', 'gluten'], 'carne'),  # Bouillon de volaille, déshydraté reconstitué
    ('25948', 'Caldo de verduras (de pastilla, preparado)', 'condimentos', ['apio', 'gluten'], None),  # Bouillon de légumes, déshydraté reconstitué
    ('11303', 'Fumet de pescado', 'condimentos', ['pescado', 'apio'], 'pescado'),  # Fumet de poisson, prêt à consommer
    ('11168', 'Alioli', 'condimentos', ['huevo', 'mostaza'], None),  # Sauce aïoli, préemballée
    ('25111', 'Chili con carne', 'otros', [], 'carne'),  # Chili con carne, préemballé
    ('25081', 'Lasaña / canelones de carne', 'otros', ['gluten', 'leche', 'huevo', 'apio'], 'carne'),  # Lasagnes ou canellonis à la viande (bolognaise)
    ('25131', 'Lasaña de verduras', 'otros', ['gluten', 'leche', 'huevo'], None),  # Lasagnes ou cannellonis aux légumes, préemballées, cuits
    ('25138', 'Cuscús con pollo', 'otros', ['gluten', 'apio'], 'carne'),  # Couscous au poulet
    ('25150', 'Cuscús de verduras', 'otros', ['gluten', 'apio'], None),  # Couscous de légumes, préemballé
    ('25002', 'Fabada / guiso de alubias con embutido (tipo cassoulet)', 'otros', ['sulfitos'], 'carne'),  # Cassoulet, appertisé
    ('36027', 'Nuggets de pollo', 'carnes', ['gluten'], None),  # Nuggets ou croquette panée de poulet, préemballé
]

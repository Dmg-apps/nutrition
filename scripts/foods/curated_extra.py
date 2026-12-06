# Ampliación (dic. 2026): más alimentos habituales en España, mismos criterios que FOODS.
# El comentario de cada línea es la descripción oficial de SR28 para poder auditar el mapeo.
FOODS_EXTRA = [
    ('28397', 'Pan multicereales', 'cereales', ['gluten']),  # Bread, multi-grain (includes whole-grain)
    ('18041', 'Pan de pita', 'cereales', ['gluten']),  # Bread, pita, white, enriched
    ('18070', 'Pan blanco tostado', 'cereales', ['gluten']),  # Bread, white, commercially prepared, toasted
    ('18364', 'Tortilla de trigo (wrap)', 'cereales', ['gluten']),  # Tortillas, ready-to-bake or -fry, flour, refrigerated
    ('18363', 'Tortilla de maíz', 'cereales', []),  # Tortillas, ready-to-bake or -fry, corn
    ('20044', 'Arroz largo / basmati (crudo)', 'cereales', []),  # Rice, white, long-grain, regular, raw, enriched
    ('20037', 'Arroz integral (cocido)', 'cereales', []),  # Rice, brown, long-grain, cooked
    ('20125', 'Pasta integral (cocida)', 'cereales', ['gluten']),  # Pasta, whole-wheat, cooked
    ('20133', 'Fideos de arroz (crudos)', 'cereales', []),  # Rice noodles, dry
    ('20029', 'Cuscús (cocido)', 'cereales', ['gluten']),  # Couscous, cooked
    ('20012', 'Bulgur (crudo)', 'cereales', ['gluten']),  # Bulgur, dry
    ('20140', 'Espelta (cruda)', 'cereales', ['gluten']),  # Spelt, uncooked
    ('20020', 'Harina de maíz', 'cereales', []),  # Cornmeal, whole-grain, yellow
    ('20132', 'Harina de avena', 'cereales', ['gluten']),  # Oat flour, partially debranned
    ('20033', 'Salvado de avena', 'cereales', ['gluten']),  # Oat bran, raw
    ('20077', 'Salvado de trigo', 'cereales', ['gluten']),  # Wheat bran, crude
    ('20078', 'Germen de trigo', 'cereales', ['gluten']),  # Wheat germ, crude
    ('08020', 'Copos de maíz (cereal de desayuno)', 'cereales', []),  # Cereals ready-to-eat, KELLOGG, KELLOGG'S Corn Flakes
    ('08037', 'Granola casera', 'cereales', ['gluten', 'frutos_cascara']),  # Cereals ready-to-eat, granola, homemade
    ('19034', 'Palomitas de maíz', 'cereales', []),  # Snacks, popcorn, air-popped
    ('18212', 'Galletas tipo María / vainilla', 'azucares', ['gluten', 'leche']),  # Cookies, vanilla wafers, lower fat
    ('18239', 'Croissant', 'azucares', ['gluten', 'leche', 'huevo']),  # Croissants, butter
    ('20066', 'Sémola de trigo', 'cereales', ['gluten']),  # Semolina, enriched
    ('20001', 'Amaranto (crudo)', 'cereales', []),  # Amaranth grain, uncooked
    ('11508', 'Boniato (cocido)', 'tuberculos', []),  # Sweet potato, cooked, baked in skin, flesh, without salt
    ('11363', 'Patata asada', 'tuberculos', []),  # Potatoes, baked, flesh, without salt
    ('11134', 'Yuca', 'tuberculos', []),  # Cassava, raw
    ('11298', 'Chirivía', 'verduras', []),  # Parsnips, raw
    ('11564', 'Nabo', 'verduras', []),  # Turnips, raw
    ('16050', 'Judías blancas (cocidas)', 'legumbres', []),  # Beans, white, mature seeds, cooked, boiled, without salt
    ('16033', 'Alubias rojas (cocidas)', 'legumbres', []),  # Beans, kidney, red, mature seeds, cooked, boiled, without salt
    ('16015', 'Judías negras (cocidas)', 'legumbres', []),  # Beans, black, mature seeds, cooked, boiled, without salt
    ('16358', 'Garbanzos en conserva', 'legumbres', []),  # Chickpeas (garbanzo beans, bengal gram), mature seeds, canned, drained solids
    ('16144', 'Lentejas rojas (crudas)', 'legumbres', []),  # Lentils, pink or red, raw
    ('11313', 'Guisantes congelados (cocidos)', 'legumbres', []),  # Peas, green, frozen, cooked, boiled, drained, without salt
    ('16001', 'Azukis (crudas)', 'legumbres', []),  # Beans, adzuki, mature seeds, raw
    ('16077', 'Altramuces (cocidos)', 'legumbres', ['altramuces']),  # Lupins, mature seeds, cooked, boiled, without salt
    ('16117', 'Soja texturizada / harina de soja desgrasada', 'proteina_vegetal', ['soja']),  # Soy flour, defatted
    ('48052', 'Gluten de trigo (para seitán)', 'proteina_vegetal', ['gluten']),  # Vital wheat gluten
    ('16127', 'Tofu sedoso', 'proteina_vegetal', ['soja']),  # Tofu, soft, prepared with calcium sulfate and magnesium chloride (nigari)
    ('14639', 'Bebida de arroz', 'bebidas_vegetales', []),  # Beverages, rice milk, unsweetened
    ('14171', 'Bebida de coco (azucarada)', 'bebidas_vegetales', []),  # Beverages, coconut milk, sweetened, fortified with calcium, vitamins A, B12, D2
    ('11291', 'Cebolleta', 'verduras', []),  # Onions, spring or scallions (includes tops and bulb), raw
    ('11951', 'Pimiento amarillo', 'verduras', []),  # Peppers, sweet, yellow, raw
    ('11943', 'Pimiento asado / del piquillo en conserva', 'verduras', []),  # Pimento, canned
    ('11819', 'Guindilla / chile fresco', 'condimentos', []),  # Peppers, hot chili, red, raw
    ('11015', 'Espárragos en conserva', 'verduras', []),  # Asparagus, canned, drained solids
    ('11147', 'Acelgas', 'verduras', []),  # Chard, swiss, raw
    ('11148', 'Acelgas (cocidas)', 'verduras', []),  # Chard, swiss, cooked, boiled, drained, without salt
    ('11458', 'Espinacas (cocidas)', 'verduras', []),  # Spinach, cooked, boiled, drained, without salt
    ('11091', 'Brócoli (cocido)', 'verduras', []),  # Broccoli, cooked, boiled, drained, without salt
    ('11136', 'Coliflor (cocida)', 'verduras', []),  # Cauliflower, cooked, boiled, drained, without salt
    ('11053', 'Judías verdes (cocidas)', 'verduras', []),  # Beans, snap, green, cooked, boiled, drained, without salt
    ('11125', 'Zanahoria (cocida)', 'verduras', []),  # Carrots, cooked, boiled, drained, without salt
    ('11423', 'Calabaza (cocida)', 'verduras', []),  # Pumpkin, cooked, boiled, drained, without salt
    ('11112', 'Lombarda', 'verduras', []),  # Cabbage, red, raw
    ('11116', 'Col china', 'verduras', []),  # Cabbage, chinese (pak-choi), raw
    ('11213', 'Endibia', 'verduras', []),  # Endive, raw
    ('11152', 'Escarola / achicoria', 'verduras', []),  # Chicory greens, raw
    ('11957', 'Hinojo', 'verduras', []),  # Fennel, bulb, raw
    ('11429', 'Rábanos', 'verduras', []),  # Radishes, raw
    ('11238', 'Setas (shiitake)', 'verduras', []),  # Mushrooms, shiitake, raw
    ('11987', 'Setas de ostra / gírgolas', 'verduras', []),  # Mushrooms, oyster, raw
    ('11261', 'Champiñones (cocinados)', 'verduras', []),  # Mushrooms, white, cooked, boiled, drained, without salt
    ('11043', 'Brotes de soja (judía mungo)', 'verduras', ['soja']),  # Mung beans, mature seeds, sprouted, raw
    ('11278', 'Okra', 'verduras', []),  # Okra, raw
    ('11568', 'Grelos / nabizas', 'verduras', []),  # Turnip greens, raw
    ('11591', 'Berros', 'verduras', []),  # Watercress, raw
    ('02054', 'Alcaparras', 'condimentos', []),  # Capers, canned
    ('09193', 'Aceitunas negras', 'verduras', []),  # Olives, ripe, canned (small-extra large)
    ('11937', 'Pepinillos en vinagre', 'verduras', []),  # Pickles, cucumber, dill or kosher dill
    ('11172', 'Maíz en conserva', 'cereales', []),  # Corn, sweet, yellow, canned, whole kernel, drained solids
    ('11583', 'Menestra de verduras congelada', 'verduras', []),  # Vegetables, mixed, frozen, unprepared
    ('11446', 'Alga nori', 'verduras', []),  # Seaweed, laver, raw
    ('11669', 'Alga wakame', 'verduras', []),  # Seaweed, wakame, raw
    ('09112', 'Pomelo', 'frutas', []),  # Grapefruit, raw, pink and red, all areas
    ('09159', 'Lima', 'frutas', []),  # Limes, raw
    ('09191', 'Nectarina', 'frutas', []),  # Nectarines, raw
    ('09263', 'Caqui', 'frutas', []),  # Persimmons, japanese, raw
    ('09062', 'Chirimoya', 'frutas', []),  # Cherimoya, raw
    ('09226', 'Papaya', 'frutas', []),  # Papayas, raw
    ('09231', 'Maracuyá', 'frutas', []),  # Passion-fruit, (granadilla), purple, raw
    ('09042', 'Moras', 'frutas', []),  # Blackberries, raw
    ('09084', 'Grosellas', 'frutas', []),  # Currants, red and white, raw
    ('09079', 'Arándanos rojos secos', 'frutas', []),  # Cranberries, dried, sweetened
    ('12104', 'Coco (pulpa)', 'frutas', []),  # Nuts, coconut meat, raw
    ('12108', 'Coco rallado', 'frutas', []),  # Nuts, coconut meat, dried (desiccated), not sweetened
    ('09291', 'Ciruelas pasas', 'frutas', []),  # Plums, dried (prunes), uncooked
    ('09032', 'Orejones de albaricoque', 'frutas', []),  # Apricots, dried, sulfured, uncooked
    ('09094', 'Higos secos', 'frutas', []),  # Figs, dried, uncooked
    ('09019', 'Compota de manzana sin azúcar', 'frutas', []),  # Applesauce, canned, unsweetened, without added ascorbic acid (includes USDA commodity)
    ('09241', 'Melocotón en almíbar', 'frutas', []),  # Peaches, canned, heavy syrup pack, solids and liquids
    ('09268', 'Piña en su jugo', 'frutas', []),  # Pineapple, canned, juice pack, solids and liquids
    ('09277', 'Plátano macho', 'frutas', []),  # Plantains, raw
    ('09296', 'Membrillo (fruta)', 'frutas', []),  # Quinces, raw
    ('09174', 'Níspero', 'frutas', []),  # Loquats, raw
    ('09164', 'Lichi', 'frutas', []),  # Litchis, raw
    ('09016', 'Zumo de manzana', 'bebidas', []),  # Apple juice, canned or bottled, unsweetened, without added ascorbic acid
    ('09273', 'Zumo de piña', 'bebidas', []),  # Pineapple juice, canned or bottled, unsweetened, without added ascorbic acid
    ('11886', 'Zumo de tomate', 'bebidas', []),  # Tomato juice, canned, without salt added
    ('12131', 'Nueces de macadamia', 'frutos_secos', ['frutos_cascara']),  # Nuts, macadamia nuts, raw
    ('12078', 'Nueces de Brasil', 'frutos_secos', ['frutos_cascara']),  # Nuts, brazilnuts, dried, unblanched
    ('12142', 'Nueces pecanas', 'frutos_secos', ['frutos_cascara']),  # Nuts, pecans
    ('12147', 'Piñones', 'frutos_secos', []),  # Nuts, pine nuts, dried
    ('12063', 'Almendras tostadas', 'frutos_secos', ['frutos_cascara']),  # Nuts, almonds, dry roasted, without salt added
    ('16390', 'Cacahuetes tostados', 'frutos_secos', ['cacahuete']),  # Peanuts, all types, dry-roasted, without salt
    ('12195', 'Crema de almendras', 'frutos_secos', ['frutos_cascara']),  # Nuts, almond butter, plain, without salt added
    ('12167', 'Castañas (asadas)', 'frutos_secos', []),  # Nuts, chestnuts, european, roasted
    ('12012', 'Semillas de cáñamo', 'frutos_secos', []),  # Seeds, hemp seed, hulled
    ('12062', 'Harina de almendra / almendra molida', 'frutos_secos', ['frutos_cascara']),  # Nuts, almonds, blanched
    ('01106', 'Leche de cabra', 'lacteos', ['leche']),  # Milk, goat, fluid, with added vitamin D
    ('01214', 'Leche evaporada', 'lacteos', ['leche']),  # Milk, canned, evaporated, without added vitamin A and vitamin D
    ('01091', 'Leche en polvo desnatada', 'lacteos', ['leche']),  # Milk, dry, nonfat, regular, without added vitamin A and vitamin D
    ('01095', 'Leche condensada', 'lacteos', ['leche']),  # Milk, canned, condensed, sweetened
    ('01120', 'Yogur de frutas desnatado (azucarado)', 'lacteos', ['leche']),  # Yogurt, fruit, low fat, 9 grams protein per 8 ounce
    ('01014', 'Queso cottage desnatado', 'lacteos', ['leche']),  # Cheese, cottage, nonfat, uncreamed, dry, large or small curd
    ('01037', 'Ricotta semidesnatada', 'lacteos', ['leche']),  # Cheese, ricotta, part skim milk
    ('01022', 'Queso gouda', 'lacteos', ['leche']),  # Cheese, gouda
    ('01040', 'Queso emmental', 'lacteos', ['leche']),  # Cheese, swiss
    ('01006', 'Queso brie', 'lacteos', ['leche']),  # Cheese, brie
    ('01004', 'Queso azul', 'lacteos', ['leche']),  # Cheese, blue
    ('01038', 'Queso curado de oveja (tipo pecorino)', 'lacteos', ['leche']),  # Cheese, romano
    ('01018', 'Queso edam', 'lacteos', ['leche']),  # Cheese, edam
    ('01035', 'Queso provolone', 'lacteos', ['leche']),  # Cheese, provolone
    ('43274', 'Queso para untar light', 'lacteos', ['leche']),  # Cheese, cream, low fat
    ('01028', 'Mozzarella light', 'lacteos', ['leche']),  # Cheese, mozzarella, part skim milk
    ('01053', 'Nata para montar', 'lacteos', ['leche']),  # Cream, fluid, heavy whipping
    ('01056', 'Nata agria', 'lacteos', ['leche']),  # Cream, sour, cultured
    ('19095', 'Helado de vainilla', 'azucares', ['leche']),  # Ice creams, vanilla
    ('19201', 'Natillas', 'azucares', ['leche', 'huevo']),  # Puddings, vanilla, ready-to-eat
    ('19094', 'Flan', 'azucares', ['leche', 'huevo']),  # Desserts, flan, caramel custard, prepared-from-recipe
    ('01003', 'Ghee / mantequilla clarificada', 'grasas', ['leche']),  # Butter oil, anhydrous
    ('01129', 'Huevo cocido', 'huevos', ['huevo']),  # Egg, whole, cooked, hard-boiled
    ('01140', 'Huevo de codorniz', 'huevos', ['huevo']),  # Egg, quail, whole, fresh, raw
    ('01130', 'Tortilla francesa', 'huevos', ['huevo']),  # Egg, whole, cooked, omelet
    ('05064', 'Pechuga de pollo (a la plancha)', 'carnes', []),  # Chicken, broilers or fryers, breast, meat only, cooked, roasted
    ('05091', 'Contramuslo de pollo con piel (crudo)', 'carnes', []),  # Chicken, broilers or fryers, thigh, meat and skin, raw
    ('05100', 'Alitas de pollo (crudas)', 'carnes', []),  # Chicken, broilers or fryers, wing, meat and skin, raw
    ('05006', 'Pollo entero con piel (crudo)', 'carnes', []),  # Chicken, broilers or fryers, meat and skin, raw
    ('05305', 'Pavo picado (crudo)', 'carnes', []),  # Ground turkey, raw
    ('07081', 'Fiambre de pavo', 'carnes', []),  # Turkey breast, sliced, prepackaged
    ('23601', 'Solomillo de ternera (crudo)', 'carnes', []),  # Beef, tenderloin, steak, separable lean only, trimmed to 1/8" fat, all grades, raw
    ('23269', 'Entrecot de ternera (crudo)', 'carnes', []),  # Beef, ribeye cap steak, boneless, separable lean only, trimmed to 0" fat, all grades, raw
    ('23572', 'Carne picada de ternera 80/20 (cruda)', 'carnes', []),  # Beef, ground, 80% lean meat / 20% fat, raw
    ('10219', 'Carne picada de cerdo (cruda)', 'carnes', []),  # Pork, fresh, ground, raw
    ('10088', 'Costillas de cerdo (crudas)', 'carnes', []),  # Pork, fresh, spareribs, separable lean and fat, raw
    ('10123', 'Panceta / bacon', 'carnes', []),  # Pork, cured, bacon, unprepared
    ('07019', 'Chorizo', 'carnes', []),  # Chorizo, pork and beef
    ('07071', 'Salchichón / salami', 'carnes', []),  # Salami, dry or hard, pork
    ('07950', 'Salchichas tipo frankfurt', 'carnes', []),  # Frankfurter, meat
    ('07010', 'Mortadela / bolonia', 'carnes', []),  # Bologna, pork
    ('07055', 'Paté de hígado', 'carnes', []),  # Pate, liver, not specified, canned
    ('05027', 'Hígado de pollo', 'carnes', []),  # Chicken, liver, all classes, raw
    ('05141', 'Pato (crudo)', 'carnes', []),  # Duck, domesticated, meat only, raw
    ('05158', 'Codorniz (cruda)', 'carnes', []),  # Quail, meat only, raw
    ('17164', 'Ciervo / venado (crudo)', 'carnes', []),  # Game meat, deer, raw
    ('17158', 'Jabalí (crudo)', 'carnes', []),  # Game meat, boar, wild, raw
    ('05641', 'Avestruz (cruda)', 'carnes', []),  # Ostrich, ground, raw
    ('17170', 'Carne de caballo (cruda)', 'carnes', []),  # Game meat, horse, raw
    ('15077', 'Salmón ahumado', 'pescados', ['pescado']),  # Fish, salmon, chinook, smoked
    ('15001', 'Boquerones / anchoas frescas', 'pescados', ['pescado']),  # Fish, anchovy, european, raw
    ('15002', 'Anchoas en aceite', 'pescados', ['pescado']),  # Fish, anchovy, european, canned in oil, drained solids
    ('15039', 'Arenque', 'pescados', ['pescado']),  # Fish, herring, Atlantic, raw
    ('15110', 'Pez espada (crudo)', 'pescados', ['pescado']),  # Fish, swordfish, raw
    ('15054', 'Rape (crudo)', 'pescados', ['pescado']),  # Fish, monkfish, raw
    ('15065', 'Abadejo / carbonero (crudo)', 'pescados', ['pescado']),  # Fish, pollock, Atlantic, raw
    ('15129', 'Rodaballo (crudo)', 'pescados', ['pescado']),  # Fish, turbot, european, raw
    ('15031', 'Mero (crudo)', 'pescados', ['pescado']),  # Fish, grouper, mixed species, raw
    ('15261', 'Tilapia (cruda)', 'pescados', ['pescado']),  # Fish, tilapia, raw
    ('15048', 'Jurel / caballa en lata (escurrida)', 'pescados', ['pescado']),  # Fish, mackerel, jack, canned, drained solids
    ('15271', 'Langostinos cocidos', 'pescados', ['crustaceos']),  # Crustaceans, shrimp, cooked (not previously frozen)
    ('15139', 'Cangrejo', 'pescados', ['crustaceos']),  # Crustaceans, crab, blue, raw
    ('15147', 'Langosta / bogavante', 'pescados', ['crustaceos']),  # Crustaceans, lobster, northern, raw
    ('15157', 'Almejas', 'pescados', ['moluscos']),  # Mollusks, clam, mixed species, raw
    ('15160', 'Almejas / berberechos en conserva', 'pescados', ['moluscos']),  # Mollusks, clam, mixed species, canned, drained solids
    ('15167', 'Ostras', 'pescados', ['moluscos']),  # Mollusks, oyster, eastern, wild, raw
    ('15163', 'Sepia (cruda)', 'pescados', ['moluscos']),  # Mollusks, cuttlefish, mixed species, raw
    ('15172', 'Vieiras', 'pescados', ['moluscos']),  # Mollusks, scallop, mixed species, raw
    ('15072', 'Huevas de pescado', 'pescados', ['pescado']),  # Fish, roe, mixed species, raw
    ('04058', 'Aceite de sésamo', 'grasas', ['sesamo']),  # Oil, sesame, salad or cooking
    ('42231', 'Aceite de linaza', 'grasas', []),  # Oil, flaxseed, cold pressed
    ('04610', 'Margarina', 'grasas', []),  # Margarine, regular, 80% fat, composite, stick, with salt
    ('04002', 'Manteca de cerdo', 'grasas', []),  # Lard
    ('19334', 'Azúcar moreno', 'azucares', []),  # Sugars, brown
    ('19912', 'Sirope de agave', 'azucares', []),  # Sweetener, syrup, agave
    ('19353', 'Sirope de arce', 'azucares', []),  # Syrups, maple
    ('19120', 'Chocolate con leche', 'azucares', ['leche', 'soja']),  # Candies, milk chocolate
    ('19125', 'Crema de cacao con avellanas', 'azucares', ['frutos_cascara', 'leche', 'soja']),  # Chocolate-flavored hazelnut spread
    ('14192', 'Cacao soluble azucarado', 'azucares', ['leche']),  # Beverages, Cocoa mix, powder
    ('19106', 'Gominolas', 'azucares', []),  # Candies, gumdrops, starch jelly pieces
    ('18133', 'Bizcocho', 'azucares', ['gluten', 'huevo', 'leche']),  # Cake, sponge, commercially prepared
    ('14411', 'Agua', 'bebidas', []),  # Beverages, water, tap, drinking
    ('14355', 'Té (infusión)', 'bebidas', []),  # Beverages, tea, black, brewed, prepared with tap water
    ('14381', 'Infusión de hierbas', 'bebidas', []),  # Beverages, tea, herb, other than chamomile, brewed
    ('14148', 'Refresco de cola', 'bebidas', []),  # Beverages, carbonated, cola, regular
    ('14146', 'Refresco de cola sin azúcar', 'bebidas', []),  # Beverages, carbonated, low calorie, cola or pepper-type, with aspartame, without caffeine
    ('14003', 'Cerveza', 'bebidas', ['gluten']),  # Alcoholic beverage, beer, regular, all
    ('14096', 'Vino tinto', 'bebidas', ['sulfitos']),  # Alcoholic beverage, wine, table, red
    ('14106', 'Vino blanco', 'bebidas', ['sulfitos']),  # Alcoholic beverage, wine, table, white
    ('06172', 'Caldo de pollo casero', 'condimentos', []),  # Soup, stock, chicken, home-prepared
    ('06700', 'Caldo de verduras', 'condimentos', []),  # Soup, vegetable broth, ready to serve
    ('11935', 'Ketchup', 'condimentos', []),  # Catsup
    ('06150', 'Salsa barbacoa', 'condimentos', []),  # Sauce, barbecue
    ('06626', 'Pesto', 'condimentos', ['leche', 'frutos_cascara']),  # Sauce, pesto, ready-to-serve, refrigerated
    ('02069', 'Vinagre de Módena (balsámico)', 'condimentos', ['sulfitos']),  # Vinegar, balsamic
    ('02030', 'Pimienta negra', 'condimentos', []),  # Spices, pepper, black
    ('02020', 'Ajo en polvo', 'condimentos', []),  # Spices, garlic powder
    ('02026', 'Cebolla en polvo', 'condimentos', []),  # Spices, onion powder
    ('02042', 'Tomillo seco', 'condimentos', []),  # Spices, thyme, dried
    ('02036', 'Romero seco', 'condimentos', []),  # Spices, rosemary, dried
    ('02004', 'Laurel', 'condimentos', []),  # Spices, bay leaf
    ('02025', 'Nuez moscada', 'condimentos', []),  # Spices, nutmeg, ground
    ('02015', 'Curry en polvo', 'condimentos', ['mostaza']),  # Spices, curry powder
    ('11165', 'Cilantro fresco', 'condimentos', []),  # Coriander (cilantro) leaves, raw
    ('02065', 'Menta / hierbabuena', 'condimentos', []),  # Spearmint, fresh
    ('02045', 'Eneldo fresco', 'condimentos', []),  # Dill weed, fresh
    ('18369', 'Bicarbonato / levadura química', 'condimentos', []),  # Leavening agents, baking powder, double-acting, sodium aluminum sulfate
    ('19177', 'Gelatina neutra en polvo', 'otros', []),  # Gelatins, dry powder, unsweetened
    ('19918', 'Edulcorante de estevia', 'azucares', []),  # Sweetener, herbal extract powder from Stevia leaf
    ('16122', 'Proteína de soja en polvo', 'suplementos', ['soja']),  # Soy protein isolate
    ('19015', 'Barrita de cereales', 'cereales', ['gluten']),  # Snacks, granola bars, hard, plain
    ('19411', 'Patatas fritas de bolsa', 'otros', []),  # Snacks, potato chips, plain, salted
    ('11841', 'Patatas fritas congeladas (al horno)', 'tuberculos', []),  # Potatoes, french fried, all types, salt not added in processing, frozen, oven-heated
    ('21224', 'Pizza margarita', 'otros', ['gluten', 'leche']),  # Pizza, cheese topping, regular crust, frozen, cooked
    ('16147', 'Hamburguesa vegetal', 'proteina_vegetal', ['soja', 'gluten']),  # Veggie burgers or soyburgers, unprepared
]

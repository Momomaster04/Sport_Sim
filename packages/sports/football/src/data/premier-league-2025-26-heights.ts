/**
 * Heights in centimetres for the 2025/26 Premier League squads, keyed by the
 * player's name as written in premier-league-2025-26.ts.
 *
 * These are approximate, gathered from general knowledge rather than an
 * official source: usually within a couple of centimetres for well-known
 * players, rougher for squad players. Correct them in the editor. A player left
 * out of this table is given a typical height for his position.
 */
export const HEIGHTS_2025_26: Record<string, number> = {
  // Liverpool
  'Alisson Becker': 193, 'Giorgi Mamardashvili': 199, 'Freddie Woodman': 185, 'Virgil van Dijk': 193,
  'Ibrahima Konaté': 194, 'Joe Gomez': 188, 'Andy Robertson': 178, 'Milos Kerkez': 180, 'Jeremie Frimpong': 171,
  'Conor Bradley': 181, 'Giovanni Leoni': 195, 'Alexis Mac Allister': 176, 'Dominik Szoboszlai': 186,
  'Ryan Gravenberch': 190, 'Curtis Jones': 185, 'Florian Wirtz': 177, 'Wataru Endo': 178, 'Mohamed Salah': 175,
  'Alexander Isak': 192, 'Hugo Ekitike': 190, 'Cody Gakpo': 193, 'Federico Chiesa': 175, 'Rio Ngumoha': 170,

  // Arsenal
  'David Raya': 183, 'Kepa Arrizabalaga': 186, 'William Saliba': 192, 'Gabriel Magalhães': 190, 'Ben White': 186,
  'Jurriën Timber': 179, 'Riccardo Calafiori': 188, 'Myles Lewis-Skelly': 178, 'Cristhian Mosquera': 188,
  'Piero Hincapié': 184, 'Martin Ødegaard': 178, 'Declan Rice': 188, 'Martín Zubimendi': 181, 'Mikel Merino': 189,
  'Christian Nørgaard': 187, 'Eberechi Eze': 178, 'Ethan Nwaneri': 176, 'Bukayo Saka': 178,
  'Gabriel Martinelli': 178, 'Leandro Trossard': 172, 'Viktor Gyökeres': 187, 'Noni Madueke': 182,
  'Kai Havertz': 193, 'Gabriel Jesus': 175,

  // Manchester City
  'Gianluigi Donnarumma': 196, 'James Trafford': 196, 'Stefan Ortega': 185, 'Rúben Dias': 187,
  'Joško Gvardiol': 185, 'John Stones': 188, 'Abdukodir Khusanov': 186, 'Nathan Aké': 180, 'Rayan Aït-Nouri': 179,
  'Matheus Nunes': 183, 'Rico Lewis': 169, 'Rodri': 191, 'Tijjani Reijnders': 185, 'Bernardo Silva': 173,
  'Phil Foden': 171, 'Rayan Cherki': 177, 'Nico González': 188, 'Mateo Kovačić': 177, 'Erling Haaland': 195,
  'Omar Marmoush': 183, 'Jérémy Doku': 173, 'Savinho': 176, 'Oscar Bobb': 178,

  // Chelsea
  'Robert Sánchez': 197, 'Filip Jørgensen': 190, 'Reece James': 182, 'Levi Colwill': 187, 'Wesley Fofana': 186,
  'Trevoh Chalobah': 190, 'Tosin Adarabioyo': 196, 'Benoît Badiashile': 194, 'Marc Cucurella': 172,
  'Malo Gusto': 179, 'Jorrel Hato': 182, 'Josh Acheampong': 186, 'Moisés Caicedo': 178, 'Enzo Fernández': 178,
  'Roméo Lavia': 181, 'Andrey Santos': 180, 'Cole Palmer': 189, 'Dário Essugo': 178, 'João Pedro': 182,
  'Liam Delap': 186, 'Estêvão': 176, 'Pedro Neto': 172, 'Jamie Gittens': 175, 'Alejandro Garnacho': 180,
  'Tyrique George': 182, 'Marc Guiu': 187,

  // Newcastle United
  'Nick Pope': 191, 'Aaron Ramsdale': 188, 'Sven Botman': 195, 'Fabian Schär': 186, 'Dan Burn': 198,
  'Malick Thiaw': 194, 'Kieran Trippier': 173, 'Tino Livramento': 182, 'Lewis Hall': 179, 'Emil Krafth': 185,
  'Bruno Guimarães': 182, 'Sandro Tonali': 181, 'Joelinton': 186, 'Jacob Ramsey': 180, 'Joe Willock': 179,
  'Lewis Miley': 186, 'Nick Woltemade': 198, 'Yoane Wissa': 176, 'Anthony Gordon': 183, 'Anthony Elanga': 178,
  'Harvey Barnes': 174, 'Jacob Murphy': 179, 'William Osula': 192,

  // Aston Villa
  'Emiliano Martínez': 195, 'Marco Bizot': 194, 'Ezri Konsa': 183, 'Pau Torres': 191, 'Tyrone Mings': 196,
  'Matty Cash': 185, 'Lucas Digne': 178, 'Ian Maatsen': 170, 'Andrés García': 177, 'Victor Lindelöf': 187,
  'Youri Tielemans': 176, 'Boubacar Kamara': 184, 'Amadou Onana': 195, 'John McGinn': 178, 'Morgan Rogers': 187,
  'Harvey Elliott': 170, 'Lamare Bogarde': 186, 'Ross Barkley': 189, 'Ollie Watkins': 180, 'Evann Guessand': 183,
  'Jadon Sancho': 180, 'Emiliano Buendía': 172, 'Donyell Malen': 179,

  // Tottenham Hotspur
  'Guglielmo Vicario': 194, 'Antonín Kinský': 190, 'Cristian Romero': 185, 'Micky van de Ven': 193,
  'Kevin Danso': 190, 'Radu Drăgușin': 191, 'Pedro Porro': 173, 'Djed Spence': 184, 'Destiny Udogie': 186,
  'Ben Davies': 181, 'Archie Gray': 179, 'João Palhinha': 190, 'Rodrigo Bentancur': 187, 'Pape Matar Sarr': 184,
  'Lucas Bergvall': 187, 'Xavi Simons': 179, 'James Maddison': 175, 'Yves Bissouma': 182, 'Mohammed Kudus': 177,
  'Dominic Solanke': 187, 'Richarlison': 184, 'Brennan Johnson': 179, 'Mathys Tel': 181,
  'Randal Kolo Muani': 187, 'Wilson Odobert': 180,

  // Manchester United
  'Senne Lammens': 193, 'Altay Bayındır': 198, 'Matthijs de Ligt': 189, 'Leny Yoro': 190,
  'Lisandro Martínez': 175, 'Harry Maguire': 194, 'Luke Shaw': 185, 'Diogo Dalot': 183, 'Noussair Mazraoui': 183,
  'Ayden Heaven': 189, 'Patrick Dorgu': 187, 'Bruno Fernandes': 179, 'Casemiro': 185, 'Manuel Ugarte': 182,
  'Kobbie Mainoo': 175, 'Mason Mount': 181, 'Amad Diallo': 173, 'Bryan Mbeumo': 171, 'Matheus Cunha': 184,
  'Benjamin Šeško': 195, 'Joshua Zirkzee': 193, 'Chido Obi': 190,

  // Brighton & Hove Albion
  'Bart Verbruggen': 193, 'Jason Steele': 188, 'Jan Paul van Hecke': 189, 'Lewis Dunk': 192, 'Igor Julio': 185,
  'Diego Coppola': 191, 'Joël Veltman': 184, 'Ferdi Kadıoğlu': 174, 'Maxim De Cuyper': 180,
  'Olivier Boscagli': 181, 'Carlos Baleba': 179, 'Yasin Ayari': 177, 'Mats Wieffer': 188, 'Jack Hinshelwood': 180,
  'James Milner': 175, 'Diego Gómez': 180, 'Georginio Rutter': 182, "Matt O'Riley": 189, 'Danny Welbeck': 185,
  'Kaoru Mitoma': 178, 'Yankuba Minteh': 178, 'Solly March': 180, 'Stefanos Tzimas': 186,
  'Charalampos Kostoulas': 182, 'Brajan Gruda': 181,

  // Nottingham Forest
  'Matz Sels': 188, 'John Victor': 190, 'Murillo': 182, 'Nikola Milenković': 195, 'Ola Aina': 184,
  'Neco Williams': 183, 'Nicolò Savona': 183, 'Jair Cunha': 190, 'Oleksandr Zinchenko': 175, 'Morato': 192,
  'Willy Boly': 195, 'Elliot Anderson': 179, 'Ibrahim Sangaré': 191, 'Nicolás Domínguez': 179, 'Ryan Yates': 185,
  'Douglas Luiz': 177, 'Morgan Gibbs-White': 179, 'James McAtee': 179, 'Chris Wood': 191,
  'Callum Hudson-Odoi': 177, 'Dan Ndoye': 184, 'Omari Hutchinson': 175, 'Igor Jesus': 182,
  'Arnaud Kalimuendo': 175, 'Dilane Bakwa': 177,

  // Crystal Palace
  'Dean Henderson': 188, 'Walter Benítez': 191, 'Marc Guéhi': 182, 'Maxence Lacroix': 190, 'Chris Richards': 188,
  'Daniel Muñoz': 179, 'Tyrick Mitchell': 175, 'Nathaniel Clyne': 175, 'Borna Sosa': 187, 'Chadi Riad': 188,
  'Adam Wharton': 180, 'Jefferson Lerma': 179, 'Will Hughes': 185, 'Daichi Kamada': 184, 'Cheick Doucouré': 180,
  'Justin Devenny': 175, 'Jean-Philippe Mateta': 192, 'Ismaïla Sarr': 185, 'Yeremy Pino': 172,
  'Eddie Nketiah': 175, 'Christantus Uche': 183, 'Romain Esse': 175,

  // AFC Bournemouth
  'Đorđe Petrović': 194, 'Will Dennis': 190, 'Marcos Senesi': 185, 'Bafodé Diakité': 185, 'James Hill': 186,
  'Adam Smith': 180, 'Adrien Truffert': 176, 'Álex Jiménez': 182, 'Julio Soler': 178, 'Veljko Milosavljević': 190,
  'Tyler Adams': 175, 'Lewis Cook': 175, 'Alex Scott': 175, 'Ryan Christie': 178, 'Marcus Tavernier': 178,
  'Justin Kluivert': 171, 'Antoine Semenyo': 185, 'Evanilson': 183, 'Amine Adli': 174, 'Eli Junior Kroupi': 182,
  'Ben Gannon-Doak': 172, 'Enes Ünal': 187,

  // Brentford
  'Caoimhín Kelleher': 188, 'Hákon Valdimarsson': 192, 'Nathan Collins': 193, 'Sepp van den Berg': 189,
  'Ethan Pinnock': 194, 'Kristoffer Ajer': 198, 'Aaron Hickey': 185, 'Rico Henry': 170, 'Michael Kayode': 183,
  'Jordan Henderson': 182, 'Mathias Jensen': 180, 'Yehor Yarmoliuk': 183, 'Vitaly Janelt': 184,
  'Mikkel Damsgaard': 180, 'Antoni Milambo': 175, 'Fábio Carvalho': 172, 'Igor Thiago': 191, 'Kevin Schade': 183,
  'Dango Ouattara': 173, 'Reiss Nelson': 175, 'Keane Lewis-Potter': 175,

  // Fulham
  'Bernd Leno': 190, 'Benjamin Lecomte': 186, 'Joachim Andersen': 192, 'Calvin Bassey': 185, 'Issa Diop': 194,
  'Jorge Cuenca': 190, 'Antonee Robinson': 183, 'Kenny Tete': 180, 'Timothy Castagne': 185,
  'Ryan Sessegnon': 178, 'Sander Berge': 195, 'Saša Lukić': 183, 'Harrison Reed': 175, 'Tom Cairney': 185,
  'Andreas Pereira': 178, 'Emile Smith Rowe': 182, 'Josh King': 178, 'Raúl Jiménez': 188, 'Rodrigo Muniz': 185,
  'Alex Iwobi': 180, 'Adama Traoré': 178, 'Harry Wilson': 173, 'Kevin': 172, 'Samuel Chukwueze': 172,

  // West Ham United
  'Alphonse Areola': 195, 'Mads Hermansen': 187, 'Max Kilman': 192, 'Jean-Clair Todibo': 190,
  'Konstantinos Mavropanos': 194, 'Aaron Wan-Bissaka': 183, 'El Hadji Malick Diouf': 183,
  'Kyle Walker-Peters': 173, 'Oliver Scarles': 180, 'Tomáš Souček': 192, 'Guido Rodríguez': 185,
  'Mateus Fernandes': 180, 'Soungoutou Magassa': 188, 'Lucas Paquetá': 180, 'Freddie Potts': 180,
  'Andy Irving': 180, 'Jarrod Bowen': 175, 'Niclas Füllkrug': 189, 'Callum Wilson': 180,
  'Crysencio Summerville': 174, 'Luis Guilherme': 175,

  // Everton
  'Jordan Pickford': 185, 'Mark Travers': 191, 'James Tarkowski': 185, 'Jarrad Branthwaite': 195,
  'Michael Keane': 191, 'Vitaliy Mykolenko': 180, "Jake O'Brien": 197, 'Nathan Patterson': 179,
  'Séamus Coleman': 177, 'Adam Aznou': 175, 'Idrissa Gueye': 174, 'James Garner': 182, 'Tim Iroegbunam': 182,
  'Kiernan Dewsbury-Hall': 178, 'Carlos Alcaraz': 177, 'Merlin Röhl': 186, 'Iliman Ndiaye': 180,
  'Jack Grealish': 180, 'Dwight McNeil': 183, 'Thierno Barry': 195, 'Beto': 194, 'Tyler Dibling': 180,

  // Wolverhampton Wanderers
  'Sam Johnstone': 193, 'Dan Bentley': 191, 'Emmanuel Agbadou': 192, 'Santiago Bueno': 190, 'Toti Gomes': 187,
  'Yerson Mosquera': 188, 'Ladislav Krejčí': 191, 'Matt Doherty': 186, 'Jackson Tchatchoua': 179,
  'David Møller Wolfe': 185, 'Hugo Bueno': 180, 'André': 176, 'João Gomes': 176, 'Jean-Ricner Bellegarde': 170,
  'Fer López': 180, 'Marshall Munetsi': 186, 'Jørgen Strand Larsen': 193, 'Jhon Arias': 172, 'Hwang Hee-chan': 177,
  'Tolu Arokodare': 197, 'Rodrigo Gomes': 175, 'Saša Kalajdžić': 200,

  // Leeds United
  'Lucas Perri': 195, 'Illan Meslier': 197, 'Karl Darlow': 185, 'Pascal Struijk': 190, 'Joe Rodon': 193,
  'Jaka Bijol': 190, 'Sebastiaan Bornauw': 191, 'Jayden Bogle': 178, 'Gabriel Gudmundsson': 183,
  'James Justin': 183, 'Sam Byram': 180, 'Ethan Ampadu': 182, 'Anton Stach': 192, 'Sean Longstaff': 181,
  'Ilia Gruev': 181, 'Ao Tanaka': 182, 'Brenden Aaronson': 177, 'Dominic Calvert-Lewin': 189, 'Lukas Nmecha': 185,
  'Noah Okafor': 185, 'Daniel James': 170, 'Wilfried Gnonto': 170, 'Joël Piroe': 186,

  // Sunderland
  'Robin Roefs': 191, 'Anthony Patterson': 189, 'Dan Ballard': 186, 'Omar Alderete': 188, 'Nordi Mukiele': 187,
  'Lutsharel Geertruida': 180, 'Reinildo Mandava': 180, 'Trai Hume': 180, 'Dennis Cirkin': 180,
  'Arthur Masuaku': 182, "Luke O'Nien": 178, 'Granit Xhaka': 186, 'Noah Sadiki': 178, 'Habib Diarra': 181,
  'Enzo Le Fée': 171, 'Dan Neil': 182, 'Chris Rigg': 180, 'Wilson Isidor': 183, 'Brian Brobbey': 180,
  'Simon Adingra': 175, 'Chemsdine Talbi': 180, 'Bertrand Traoré': 179, 'Eliezer Mayenda': 183,
  'Romaine Mundle': 175,

  // Burnley
  'Martin Dúbravka': 191, 'Max Weiß': 188, 'Kyle Walker': 183, 'Maxime Estève': 191, 'Joe Worrall': 193,
  'Axel Tuanzebe': 186, 'Hjalmar Ekdal': 187, 'Quilindschy Hartman': 182, 'Lucas Pires': 182,
  'Connor Roberts': 175, 'Oliver Sonne': 184, 'Josh Cullen': 175, 'Lesley Ugochukwu': 189,
  'Florentino Luís': 184, 'Hannibal Mejbri': 177, 'Josh Laurent': 188, 'Lyle Foster': 185, 'Zian Flemming': 186,
  'Jaidon Anthony': 183, 'Armando Broja': 191, 'Marcus Edwards': 168, 'Loum Tchaouna': 180,
  'Jacob Bruun Larsen': 183,
};

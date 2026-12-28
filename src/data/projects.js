import crops from '../assets/work/town-farm.webp'
import lab from '../assets/work/town-lab.webp'
import parsu from '../assets/work/parsu-venture.webp'
import visitahonSite from '../assets/work/visitahon-site.webp'
import visitahonBrand from '../assets/work/visitahon-brand.webp'
import door from '../assets/work/door-to-door.webp'
import mvp from '../assets/work/mvp.webp'

// Each project is also a stop in the 3D town. `id` must match a stop in
// world/createTown.js. `board` / `ink` colour its sign in both places.
export const projects = [
  {
    id: 'farm',
    name: 'Crops-Sikap',
    place: 'the farm',
    board: '#1e6b45',
    ink: '#ffffff',
    kind: 'Mobile app, in development',
    short: 'Helps farmers in Partido identify crop diseases from a photo.',
    body: 'A mobile system that classifies diseases in five crops grown around Partido: sitaw, okra, sili, kalabasa and ampalaya. After a photo is classified, it suggests how to prevent the problem from spreading. I am focusing on Tigaon first, so the results can be checked with local crops.',
    tools: ['PostgreSQL', 'Supabase', 'Image classification'],
    images: [{ src: crops, alt: 'The Crops-Sikap farm in the 3D town, with rows of five different crops' }],
  },
  {
    id: 'lab',
    name: 'NPRC Lab Systems',
    place: 'the laboratory',
    board: '#ffffff',
    ink: '#14213d',
    kind: 'Two web apps, in development',
    short: 'Inventory and appointment booking for a university research laboratory.',
    body: 'Two connected needs for the Bioassay and Potential Drug Screening Research Laboratory of the Natural Products Research Center. One app keeps track of the laboratory inventory. The other lets people sign up, log in and book a laboratory appointment.',
    tools: ['React', 'Supabase'],
    images: [{ src: lab, alt: 'The NPRC laboratory building in the 3D town, with a large flask on its roof' }],
  },
  {
    id: 'campus',
    name: 'ParSU Venture',
    place: 'the campus',
    board: '#1267d6',
    ink: '#ffffff',
    kind: '3D game',
    short: 'A 3D game set on the Partido State University campus.',
    body: 'A third-person game made in Unity where you walk around Partido State University. It is the reason this portfolio has a town in it: I like places you can explore more than pages you only read.',
    tools: ['Unity', 'C#'],
    images: [{ src: parsu, alt: 'ParSU Venture title screen, with a player character facing the university gate' }],
  },
  {
    id: 'plaza',
    name: 'Visitahon Tigaon',
    place: 'the town plaza',
    board: '#ffc91f',
    ink: '#14213d',
    kind: 'Tourism website and branding',
    short: 'A tourism website and visual identity for my hometown.',
    body: 'A website that invites people to explore Tigaon, with events, a town tour and trip planning. I also designed the badge, which carries the sunflower, the town and its people onto shirts, tote bags and bottles.',
    tools: ['Web design', 'Logo design', 'Merchandise'],
    images: [
      { src: visitahonSite, alt: 'Visitahon Tigaon homepage over an aerial photo of farmland and Mt. Isarog' },
      { src: visitahonBrand, alt: 'Visitahon Tigaon badge printed on a shirt, a tote bag and a water bottle' },
    ],
  },
  {
    id: 'terminal',
    name: 'Door To Door',
    place: 'the terminal',
    board: '#0f5c6e',
    ink: '#ffffff',
    kind: 'Mobile app design',
    short: 'An app design for renting out your vehicle and booking a ride.',
    body: 'A mobile app design that lets owners earn from a vehicle they are not using. Renters see what is nearby on a map, compare cars and motorcycles, and book from the same screen.',
    tools: ['UI design', 'Mobile'],
    images: [{ src: door, alt: 'Door To Door app screens showing a map, vehicle choices and a booking button' }],
  },
  {
    id: 'store',
    name: 'MVP Retailer',
    place: 'the sari-sari store',
    board: '#d8322a',
    ink: '#ffffff',
    kind: 'Landing page design',
    short: 'A landing page for an all-in-one retailer app.',
    body: 'A landing page design for an app that turns one phone into a small business: prepaid load, bills payment, airline tickets and vehicle insurance. The page has to explain six services quickly, so the phone sits in the middle and every service connects to it.',
    tools: ['Web design', 'Graphic design'],
    images: [{ src: mvp, alt: 'MVP Retailer landing page, with a phone connected to six services' }],
  },
]

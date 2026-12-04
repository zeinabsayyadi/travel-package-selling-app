export interface DemoImageSource {
  productSlug: string;
  fileTitle: string;
  imageUrl: string;
  altText: string;
  artist: string;
  license: string;
  sourceUrl: string;
  licenseUrl: string;
}

const image = (
  productSlug: string,
  fileTitle: string,
  imageUrl: string,
  altText: string,
  artist: string,
  license: string,
  sourceUrl: string,
  licenseUrl: string,
): DemoImageSource => ({
  productSlug,
  fileTitle,
  imageUrl,
  altText,
  artist,
  license,
  sourceUrl,
  licenseUrl,
});

export const demoImageSources: DemoImageSource[] = [
  image(
    'demo-package-tehran-kish',
    'File:Kish Island south coast.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/Kish_Island_south_coast.jpg/1280px-Kish_Island_south_coast.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'ساحل جنوبی جزیرهٔ کیش در تصویر نمایشی بستهٔ سفر',
    'Orijentolog',
    'CC BY 4.0',
    'https://commons.wikimedia.org/wiki/File:Kish_Island_south_coast.jpg',
    'https://creativecommons.org/licenses/by/4.0',
  ),
  image(
    'demo-package-shiraz-istanbul-izmir',
    'File:Istanbul Skyline - 2014.10 - panoramio.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4c/Istanbul_Skyline_-_2014.10_-_panoramio.jpg/1280px-Istanbul_Skyline_-_2014.10_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'نمایی از خط آسمان استانبول برای برنامهٔ سفر نمایشی',
    'rheins',
    'CC BY 3.0',
    'https://commons.wikimedia.org/wiki/File:Istanbul_Skyline_-_2014.10_-_panoramio.jpg',
    'https://creativecommons.org/licenses/by/3.0',
  ),
  image(
    'demo-package-tehran-pattaya',
    'File:DFC 5191 Nighttime aerial view of Pattayas illuminated beachfront road and sandy shoreline stretching along the dark Gulf waters.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/DFC_5191_Nighttime_aerial_view_of_Pattayas_illuminated_beachfront_road_and_sandy_shoreline_stretching_along_the_dark_Gulf_waters.jpg/1280px-DFC_5191_Nighttime_aerial_view_of_Pattayas_illuminated_beachfront_road_and_sandy_shoreline_stretching_along_the_dark_Gulf_waters.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'ساحل و نوار ساحلی پاتایا در تصویر نمایشی بستهٔ سفر',
    'PattayaPatrol',
    'CC BY-SA 4.0',
    'https://commons.wikimedia.org/wiki/File:DFC_5191_Nighttime_aerial_view_of_Pattayas_illuminated_beachfront_road_and_sandy_shoreline_stretching_along_the_dark_Gulf_waters.jpg',
    'https://creativecommons.org/licenses/by-sa/4.0',
  ),
  image(
    'demo-package-tehran-cappadocia',
    'File:Hot air balloon at sunrise over Cappadocia, Turkey.JPG',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/Hot_air_balloon_at_sunrise_over_Cappadocia%2C_Turkey.JPG/1280px-Hot_air_balloon_at_sunrise_over_Cappadocia%2C_Turkey.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'بالن هوای گرم بر فراز کاپادوکیه هنگام طلوع آفتاب',
    'MusikAnimal',
    'CC BY-SA 4.0',
    'https://commons.wikimedia.org/wiki/File:Hot_air_balloon_at_sunrise_over_Cappadocia,_Turkey.JPG',
    'https://creativecommons.org/licenses/by-sa/4.0',
  ),
  image(
    'demo-package-shiraz-qeshm',
    'File:Mangrove forests of Qeshm 13961110 21.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/b/bf/Mangrove_forests_of_Qeshm_13961110_21.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',
    'جنگل‌های حرا در جزیرهٔ قشم برای تصویر نمایشی سفر',
    'Davood Marzizadeh',
    'CC BY 4.0',
    'https://commons.wikimedia.org/wiki/File:Mangrove_forests_of_Qeshm_13961110_21.jpg',
    'https://creativecommons.org/licenses/by/4.0',
  ),
  image(
    'demo-package-tehran-yazd',
    'File:Traditional Hotel, Yazd, Iran (14473821732).jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/Traditional_Hotel%2C_Yazd%2C_Iran_%2814473821732%29.jpg/1280px-Traditional_Hotel%2C_Yazd%2C_Iran_%2814473821732%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'نمای اقامتگاه سنتی در یزد برای برنامهٔ نمایشی',
    'Julia Maudlin',
    'CC BY 2.0',
    'https://commons.wikimedia.org/wiki/File:Traditional_Hotel,_Yazd,_Iran_(14473821732).jpg',
    'https://creativecommons.org/licenses/by/2.0',
  ),
  image(
    'demo-package-tehran-istanbul',
    'File:Historical peninsula and modern skyline of Istanbul.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cb/Historical_peninsula_and_modern_skyline_of_Istanbul.jpg/1280px-Historical_peninsula_and_modern_skyline_of_Istanbul.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'نمای هوایی بخش تاریخی و خط آسمان استانبول',
    'Hunanuk',
    'CC0',
    'https://commons.wikimedia.org/wiki/File:Historical_peninsula_and_modern_skyline_of_Istanbul.jpg',
    'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
  ),
  image(
    'demo-package-isfahan-georgia',
    'File:Old Town, Tbilisi, Georgia (48808308233).jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c7/Old_Town%2C_Tbilisi%2C_Georgia_%2848808308233%29.jpg/1280px-Old_Town%2C_Tbilisi%2C_Georgia_%2848808308233%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'بافت قدیمی تفلیس در گرجستان برای برنامهٔ سفر نمایشی',
    'Andrew Milligan sumo',
    'CC BY 2.0',
    'https://commons.wikimedia.org/wiki/File:Old_Town,_Tbilisi,_Georgia_(48808308233).jpg',
    'https://creativecommons.org/licenses/by/2.0',
  ),
  image(
    'demo-flight-tehran-istanbul',
    'File:Gümüşhane Airplane - Turkish Airlines 06.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/99/G%C3%BCm%C3%BC%C5%9Fhane_Airplane_-_Turkish_Airlines_06.jpg/1280px-G%C3%BCm%C3%BC%C5%9Fhane_Airplane_-_Turkish_Airlines_06.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'هواپیمای مسافربری در فرودگاه برای کارت پرواز نمایشی',
    'Houss 2020',
    'CC0',
    'https://commons.wikimedia.org/wiki/File:G%C3%BCm%C3%BC%C5%9Fhane_Airplane_-_Turkish_Airlines_06.jpg',
    'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
  ),
  image(
    'demo-flight-tehran-antalya',
    'File:Commercial flight B6563 ORD to FLL airplane N632JB Airbus A320-232.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/23/Commercial_flight_B6563_ORD_to_FLL_airplane_N632JB_Airbus_A320-232.jpg/1280px-Commercial_flight_B6563_ORD_to_FLL_airplane_N632JB_Airbus_A320-232.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'هواپیمای مسافربری ایرباس در فرودگاه برای تصویر پرواز نمونه',
    'CC0 airplane FLL airport',
    'CC0',
    'https://commons.wikimedia.org/wiki/File:Commercial_flight_B6563_ORD_to_FLL_airplane_N632JB_Airbus_A320-232.jpg',
    'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
  ),
  image(
    'demo-flight-tehran-dubai',
    'File:Saudi Arabian Airlines B787-9 (HZ-ARC) taxiing at Manchester Airport (2).jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/26/Saudi_Arabian_Airlines_B787-9_%28HZ-ARC%29_taxiing_at_Manchester_Airport_%282%29.jpg/1280px-Saudi_Arabian_Airlines_B787-9_%28HZ-ARC%29_taxiing_at_Manchester_Airport_%282%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'هواپیمای مسافربری در حال حرکت روی باند فرودگاه',
    'Riik@mctr',
    'CC BY-SA 2.0',
    'https://commons.wikimedia.org/wiki/File:Saudi_Arabian_Airlines_B787-9_(HZ-ARC)_taxiing_at_Manchester_Airport_(2).jpg',
    'https://creativecommons.org/licenses/by-sa/2.0',
  ),
  image(
    'demo-flight-shiraz-tehran',
    'File:Long Range Soviet Airliner Tu-114.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/99/Long_Range_Soviet_Airliner_Tu-114.jpg/1280px-Long_Range_Soviet_Airliner_Tu-114.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'هواپیمای مسافربری توربوپراپ در تصویر آرشیوی',
    'Peer.Gynt',
    'CC BY-SA 2.0',
    'https://commons.wikimedia.org/wiki/File:Long_Range_Soviet_Airliner_Tu-114.jpg',
    'https://creativecommons.org/licenses/by-sa/2.0',
  ),
  image(
    'demo-flight-tehran-kish',
    'File:All Nippon Airways Boeing 787-9 JA899A landing at Taipei Songshan April 2026 1.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/All_Nippon_Airways_Boeing_787-9_JA899A_landing_at_Taipei_Songshan_April_2026_1.jpg/1280px-All_Nippon_Airways_Boeing_787-9_JA899A_landing_at_Taipei_Songshan_April_2026_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'هواپیمای مسافربری در حال فرود برای تصویر پرواز نمونه',
    '4300streetcar',
    'CC BY 4.0',
    'https://commons.wikimedia.org/wiki/File:All_Nippon_Airways_Boeing_787-9_JA899A_landing_at_Taipei_Songshan_April_2026_1.jpg',
    'https://creativecommons.org/licenses/by/4.0',
  ),
  image(
    'demo-flight-tehran-bangkok',
    'File:ProCharter JetStream 9J-PCU Mfuwe Jul23 R16 07408.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/ProCharter_JetStream_9J-PCU_Mfuwe_Jul23_R16_07408.jpg/1280px-ProCharter_JetStream_9J-PCU_Mfuwe_Jul23_R16_07408.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'هواپیمای منطقه‌ای در فرودگاه برای تصویر نمایشی',
    'Timothy A. Gonsalves',
    'CC BY-SA 4.0',
    'https://commons.wikimedia.org/wiki/File:ProCharter_JetStream_9J-PCU_Mfuwe_Jul23_R16_07408.jpg',
    'https://creativecommons.org/licenses/by-sa/4.0',
  ),
  image(
    'demo-flight-istanbul-izmir',
    'File:Hangar and plane readying for takeoff, Allegheny County Airport, 2026-09-26.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c7/Hangar_and_plane_readying_for_takeoff%2C_Allegheny_County_Airport%2C_2026-09-26.jpg/1280px-Hangar_and_plane_readying_for_takeoff%2C_Allegheny_County_Airport%2C_2026-09-26.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'هواپیمای کوچک آمادهٔ برخاستن در فرودگاه',
    'Cbaile19',
    'CC0',
    'https://commons.wikimedia.org/wiki/File:Hangar_and_plane_readying_for_takeoff,_Allegheny_County_Airport,_2026-09-26.jpg',
    'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
  ),
  image(
    'demo-hotel-kish',
    'File:Kish island beach.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/4/47/Kish_island_beach.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',
    'ساحل جزیرهٔ کیش در تصویر مقصد اقامت نمایشی',
    'Bahareh8909',
    'CC BY 4.0',
    'https://commons.wikimedia.org/wiki/File:Kish_island_beach.jpg',
    'https://creativecommons.org/licenses/by/4.0',
  ),
  image(
    'demo-hotel-istanbul',
    'File:2008-03-06 a guest room of Grand Hotel Kaohsiung.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b8/2008-03-06_a_guest_room_of_Grand_Hotel_Kaohsiung.jpg/1280px-2008-03-06_a_guest_room_of_Grand_Hotel_Kaohsiung.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'اتاق مهمان هتل در تصویر نمونهٔ اقامتگاه',
    'bizmac',
    'CC BY 2.0',
    'https://commons.wikimedia.org/wiki/File:2008-03-06_a_guest_room_of_Grand_Hotel_Kaohsiung.jpg',
    'https://creativecommons.org/licenses/by/2.0',
  ),
  image(
    'demo-hotel-cappadocia',
    'File:Futu-Changsheng-Hotel-guest-room-0052.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/ff/Futu-Changsheng-Hotel-guest-room-0052.jpg/1280px-Futu-Changsheng-Hotel-guest-room-0052.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'اتاق مهمان هتل در تصویر نمونهٔ اقامتگاه',
    'Vmenkov',
    'CC BY-SA 3.0',
    'https://commons.wikimedia.org/wiki/File:Futu-Changsheng-Hotel-guest-room-0052.jpg',
    'https://creativecommons.org/licenses/by-sa/3.0',
  ),
  image(
    'demo-hotel-pattaya',
    'File:Flamingo Wellness and Conference Hotel. Staircase. - Balatonfüred, Hungary.JPG',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c2/Flamingo_Wellness_and_Conference_Hotel._Staircase._-_Balatonf%C3%BCred%2C_Hungary.JPG/1280px-Flamingo_Wellness_and_Conference_Hotel._Staircase._-_Balatonf%C3%BCred%2C_Hungary.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'راه‌پلهٔ داخلی هتل در تصویر نمونهٔ اقامتگاه',
    'Globetrotter19',
    'CC BY-SA 3.0',
    'https://commons.wikimedia.org/wiki/File:Flamingo_Wellness_and_Conference_Hotel._Staircase._-_Balatonf%C3%BCred,_Hungary.JPG',
    'https://creativecommons.org/licenses/by-sa/3.0',
  ),
  image(
    'demo-hotel-yazd',
    'File:Traditional hotel Yazd.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/Traditional_hotel_Yazd.jpg/1280px-Traditional_hotel_Yazd.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'فضای داخلی یک هتل سنتی در یزد',
    's1ingshot',
    'CC BY 2.0',
    'https://commons.wikimedia.org/wiki/File:Traditional_hotel_Yazd.jpg',
    'https://creativecommons.org/licenses/by/2.0',
  ),
  image(
    'demo-hotel-izmir',
    'File:Lobby lounge of Amantaka Suite Amantaka luxury Resort & Hotel Luang Prabang Laos.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b1/Lobby_lounge_of_Amantaka_Suite_Amantaka_luxury_Resort_%26_Hotel_Luang_Prabang_Laos.jpg/1280px-Lobby_lounge_of_Amantaka_Suite_Amantaka_luxury_Resort_%26_Hotel_Luang_Prabang_Laos.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'فضای نشیمن هتل در تصویر نمونهٔ اقامتگاه',
    'Basile Morin',
    'CC BY-SA 4.0',
    'https://commons.wikimedia.org/wiki/File:Lobby_lounge_of_Amantaka_Suite_Amantaka_luxury_Resort_%26_Hotel_Luang_Prabang_Laos.jpg',
    'https://creativecommons.org/licenses/by-sa/4.0',
  ),
  image(
    'demo-activity-persepolis',
    'File:Columns in Persepolis, Iran.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/Columns_in_Persepolis%2C_Iran.jpg/1280px-Columns_in_Persepolis%2C_Iran.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'ستون‌های تخت جمشید برای تصویر تور فرهنگی نمایشی',
    'Carole Raddato',
    'CC BY-SA 2.0',
    'https://commons.wikimedia.org/wiki/File:Columns_in_Persepolis,_Iran.jpg',
    'https://creativecommons.org/licenses/by-sa/2.0',
  ),
  image(
    'demo-activity-tehran-sightseeing',
    'File:Towers in Tehran City at night.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/2/2b/Towers_in_Tehran_City_at_night.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',
    'نمای شبانهٔ برج میلاد و شهر تهران',
    'Mehrad Watson',
    'CC BY-SA 3.0',
    'https://commons.wikimedia.org/wiki/File:Towers_in_Tehran_City_at_night.jpg',
    'https://creativecommons.org/licenses/by-sa/3.0',
  ),
  image(
    'demo-activity-bosphorus-cruise',
    'File:Istanbul ferry at sunset on the Bosphorus - Tarik Kaan Muslu.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/03/Istanbul_ferry_at_sunset_on_the_Bosphorus_-_Tarik_Kaan_Muslu.jpg/1280px-Istanbul_ferry_at_sunset_on_the_Bosphorus_-_Tarik_Kaan_Muslu.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'کشتی مسافربری روی تنگهٔ بسفر هنگام غروب',
    'Tarikkaanmuslu',
    'CC BY-SA 4.0',
    'https://commons.wikimedia.org/wiki/File:Istanbul_ferry_at_sunset_on_the_Bosphorus_-_Tarik_Kaan_Muslu.jpg',
    'https://creativecommons.org/licenses/by-sa/4.0',
  ),
  image(
    'demo-activity-cappadocia-sunrise',
    'File:Hot air balloon ride at sunrise in Cappadocia 4.JPG',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/Hot_air_balloon_ride_at_sunrise_in_Cappadocia_4.JPG/1280px-Hot_air_balloon_ride_at_sunrise_in_Cappadocia_4.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'بالن‌سواری هنگام طلوع آفتاب در کاپادوکیه',
    'Wolfgang Moroder',
    'CC BY-SA 3.0',
    'https://commons.wikimedia.org/wiki/File:Hot_air_balloon_ride_at_sunrise_in_Cappadocia_4.JPG',
    'https://creativecommons.org/licenses/by-sa/3.0',
  ),
  image(
    'demo-activity-kish-watersports',
    'File:Jet ski in Tanjung Benoa Bali.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/2/23/Jet_ski_in_Tanjung_Benoa_Bali.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',
    'جت‌اسکی روی آب در تصویر نمونهٔ ورزش آبی',
    'Pinterpandai.com',
    'CC BY-SA 3.0',
    'https://commons.wikimedia.org/wiki/File:Jet_ski_in_Tanjung_Benoa_Bali.jpg',
    'https://creativecommons.org/licenses/by-sa/3.0',
  ),
  image(
    'demo-activity-pattaya-island',
    'File:DZ6 3546 Sunlit pier at Klaeng Kachet Rayong - a bright green speedboat bobbing in calm blue waters under a clear sky.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/eb/DZ6_3546_Sunlit_pier_at_Klaeng_Kachet_Rayong_-_a_bright_green_speedboat_bobbing_in_calm_blue_waters_under_a_clear_sky.jpg/1280px-DZ6_3546_Sunlit_pier_at_Klaeng_Kachet_Rayong_-_a_bright_green_speedboat_bobbing_in_calm_blue_waters_under_a_clear_sky.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'قایق تندرو در اسکله‌ای در منطقهٔ رایونگ تایلند',
    'PattayaPatrol',
    'CC BY-SA 4.0',
    'https://commons.wikimedia.org/wiki/File:DZ6_3546_Sunlit_pier_at_Klaeng_Kachet_Rayong_-_a_bright_green_speedboat_bobbing_in_calm_blue_waters_under_a_clear_sky.jpg',
    'https://creativecommons.org/licenses/by-sa/4.0',
  ),
  image(
    'demo-activity-shiraz-walk',
    'File:Vakil Bazaar 3.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6d/Vakil_Bazaar_3.jpg/1280px-Vakil_Bazaar_3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'بازار وکیل شیراز برای تصویر پیاده‌روی فرهنگی',
    'Stran96r',
    'CC BY-SA 4.0',
    'https://commons.wikimedia.org/wiki/File:Vakil_Bazaar_3.jpg',
    'https://creativecommons.org/licenses/by-sa/4.0',
  ),
  image(
    'demo-activity-qeshm-mangrove',
    'File:Mangrove Forests, Qeshm.jpg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e0/Mangrove_Forests%2C_Qeshm.jpg/1280px-Mangrove_Forests%2C_Qeshm.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail',
    'جنگل‌های حرا و بندر تابل در جزیرهٔ قشم',
    'Qeshmnil',
    'CC BY-SA 4.0',
    'https://commons.wikimedia.org/wiki/File:Mangrove_Forests,_Qeshm.jpg',
    'https://creativecommons.org/licenses/by-sa/4.0',
  ),
  image(
    'demo-activity-istanbul-cooking',
    'File:Doner kebab, Istanbul, Turkey.JPG',
    'https://upload.wikimedia.org/wikipedia/commons/8/8e/Doner_kebab%2C_Istanbul%2C_Turkey.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',
    'دونر کباب در استانبول برای کارگاه نمایشی آشپزی ترکی',
    'Shoestring',
    'CC BY-SA 4.0',
    'https://commons.wikimedia.org/wiki/File:Doner_kebab,_Istanbul,_Turkey.JPG',
    'https://creativecommons.org/licenses/by-sa/4.0',
  ),
];

export const demoImageSourceMap = new Map(
  demoImageSources.map((source) => [source.productSlug, source]),
);

export function validateDemoImageSources(
  sources: readonly DemoImageSource[],
  products: readonly { slug: string }[],
): void {
  if (sources.length !== 30 || products.length !== 30) {
    throw new Error('Exactly 30 demo products and licensed image sources are required.');
  }
  const slugs = sources.map(({ productSlug }) => productSlug);
  const imageUrls = sources.map(({ imageUrl }) => imageUrl);
  const sourceUrls = sources.map(({ sourceUrl }) => sourceUrl);
  if (
    new Set(slugs).size !== 30 ||
    new Set(imageUrls).size !== 30 ||
    new Set(sourceUrls).size !== 30
  ) {
    throw new Error('Demo image product slugs, image URLs, and source files must be unique.');
  }
  const productSlugs = new Set(products.map(({ slug }) => slug));
  if (slugs.some((slug) => !productSlugs.has(slug)) || productSlugs.size !== 30) {
    throw new Error('Every demo product must have exactly one corresponding image source.');
  }

  const allowedLicense = /^(?:CC0|CC BY(?:-SA)? [234]\.0)$/;
  for (const source of sources) {
    const imageUrl = new URL(source.imageUrl);
    const sourceUrl = new URL(source.sourceUrl);
    const licenseUrl = new URL(source.licenseUrl);
    const expectedLicensePath =
      source.license === 'CC0'
        ? '/publicdomain/zero/1.0'
        : `/licenses/${source.license.startsWith('CC BY-SA') ? 'by-sa' : 'by'}/${source.license.match(/\d\.\d/)?.[0]}`;
    if (
      imageUrl.protocol !== 'https:' ||
      !['thumb.wikimedia.org', 'upload.wikimedia.org'].includes(imageUrl.hostname) ||
      sourceUrl.protocol !== 'https:' ||
      sourceUrl.hostname !== 'commons.wikimedia.org' ||
      licenseUrl.protocol !== 'https:' ||
      licenseUrl.hostname !== 'creativecommons.org' ||
      (licenseUrl.pathname !== expectedLicensePath &&
        !licenseUrl.pathname.startsWith(`${expectedLicensePath}/`)) ||
      !allowedLicense.test(source.license) ||
      !source.fileTitle.trim() ||
      !source.artist.trim() ||
      !source.altText.trim() ||
      `${source.fileTitle} — ${source.artist} — ${source.license}`.length > 300
    ) {
      throw new Error(`Invalid image source or attribution for ${source.productSlug}.`);
    }
  }
}

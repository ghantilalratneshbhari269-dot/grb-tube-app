import { thumbnailUrl, type Video } from '@/lib/youtube';

// Verified live, embeddable Bhojpuri videos — used when live search is unavailable.
export const CURATED_SONGS: Video[] = [
  { id: 'c4JD7rEtIj8', title: 'Chhalakata Hamro Jawaniya — पवन सिंह, काजल राघवानी', channel: 'Worldwide Records Bhojpuri', duration: 209, views: 881965193 },
  { id: 'cQM55aOrZCg', title: 'राजाजी के दिलवा — पवन सिंह, शिवानी सिंह', channel: 'DRS Music', duration: 191, views: 512470473 },
  { id: 'Nd3PmNWqpPQ', title: 'टूट जाई पलंग राजा जी — खेसारी लाल यादव, अम्रपाली दुबे', channel: 'PBR MUSIC', duration: 219, views: 424286945 },
  { id: 'j1PFv7qIPXo', title: 'सड़िया — पवन सिंह, शिवानी सिंह', channel: 'Aadishakti Films', duration: 185, views: 466416022 },
  { id: 'f30NGPhz36Q', title: 'बबुआन — पवन सिंह, शिल्पी राज, चांदनी सिंह', channel: 'Sur Music', duration: 212, views: 360333162 },
  { id: 'skaKitbOxrA', title: 'Sorry Sorry — पवन सिंह, काजल राघवानी', channel: 'Worldwide Records Bhojpuri', duration: 134, views: 164857106 },
  { id: 'KVlc-KJywWA', title: 'चूल्हा अलगे जरी — पवन सिंह, शिवानी सिंह', channel: 'Meera Music', duration: 204, views: 142824021 },
  { id: 'JUhcNNwha7w', title: 'कमर में दागी — खेसारी लाल यादव, शिल्पी राज', channel: 'Aaradhya Films', duration: 200, views: 139563280 },
  { id: 'o1Pn5ChX3Eo', title: 'हमरो उमर लाग जाए — पवन सिंह, गरिमा परिहार', channel: 'Worldwide Records Bhojpuri', duration: 214, views: 161337494 },
  { id: '3f9QLyW-XuQ', title: 'राते दिया बुताके — पवन सिंह, अम्रपाली दुबे', channel: 'Wave Music Express', duration: 216, views: 30176830 },
  { id: 'FC1m0rEJgXc', title: 'गवानावा ना जाईब रे — शिल्पी राज', channel: 'Shilpi Raj Hits', duration: 201, views: 18396406 },
  { id: 'YeFkmNoCztM', title: 'मोर करेजा हो — पवन सिंह', channel: 'Pawan Singh Official', duration: 161, views: 58970558 },
].map((song) => ({ ...song, uploaded: 0, thumbnail: thumbnailUrl(song.id) }));

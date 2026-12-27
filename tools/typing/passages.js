/* Typing test passages and the Inscript (Devanagari) keyboard chart.
   All passages are original text written for this tool. */
(function (global) {
  'use strict';

  var passages = [
    { id: 'samay', label: 'समय (easy)', text:
      'समय सबसे कीमती धन है। जो व्यक्ति समय का सम्मान करता है, वही जीवन में आगे बढ़ता है। आलस्य मनुष्य का सबसे बड़ा शत्रु है। इसलिए हर दिन का काम उसी दिन पूरा करने का संकल्प लेना चाहिए।' },
    { id: 'bharat', label: 'भारत (medium)', text:
      'भारत एक विशाल देश है। यहाँ अनेक भाषाएँ और संस्कृतियाँ मिलकर एकता का निर्माण करती हैं। हमें अपनी भाषा पर गर्व होना चाहिए और दूसरों की भाषा का सम्मान भी करना चाहिए। शिक्षा ही वह शक्ति है जो समाज को दिशा देती है।' },
    { id: 'swasthya', label: 'स्वास्थ्य (medium)', text:
      'सुबह की सैर स्वास्थ्य के लिए अत्यंत लाभदायक है। खुली हवा में चलने से मन प्रसन्न रहता है और शरीर में नई ऊर्जा आती है। जो लोग प्रतिदिन प्रातःकाल उठकर व्यायाम करते हैं, वे रोगों से दूर रहते हैं। संयम और नियमितता ही अच्छे स्वास्थ्य का आधार है।' },
    { id: 'english', label: 'English (practice)', text:
      'The quick brown fox jumps over the lazy dog while the sun sets behind the quiet hills. Good typing comes from steady practice, not speed alone. Keep your wrists relaxed, look at the screen and let your fingers find the keys.' }
  ];

  // Inscript layout, IS 16350 (the layout built into Windows as "Hindi Traditional").
  // Each entry: [english key, normal char, shift char]
  var inscript = [
    ['1', '1', 'ऍ'], ['2', '2', 'ॅ'], ['3', '3', '्र'], ['4', '4', 'र्'], ['5', '5', 'ज्ञ'],
    ['6', '6', 'त्र'], ['7', '7', 'क्ष'], ['8', '8', 'श्र'], ['9', '9', '('], ['0', '0', ')'],
    ['-', '-', 'ः'], ['=', 'ृ', 'ऋ'],
    ['Q', 'ौ', 'औ'], ['W', 'ै', 'ऐ'], ['E', 'ा', 'आ'], ['R', 'ी', 'ई'], ['T', 'ू', 'ऊ'],
    ['Y', 'ब', 'भ'], ['U', 'ह', 'ङ'], ['I', 'ग', 'घ'], ['O', 'द', 'ध'], ['P', 'ज', 'झ'],
    ['[', 'ड', 'ढ'], [']', '़', 'ञ'], ['\\', 'ॉ', 'ऑ'],
    ['A', 'ो', 'ओ'], ['S', 'े', 'ए'], ['D', '्', 'अ'], ['F', 'ि', 'इ'], ['G', 'ु', 'उ'],
    ['H', 'प', 'फ'], ['J', 'र', 'ऱ'], ['K', 'क', 'ख'], ['L', 'त', 'थ'], [';', 'च', 'छ'], ["'", 'ट', 'ठ'],
    ['Z', 'ॆ', 'ऎ'], ['X', 'ं', 'ँ'], ['C', 'म', 'ण'], ['V', 'न', 'ऩ'], ['B', 'व', 'ऴ'],
    ['N', 'ल', 'ळ'], ['M', 'स', 'श'], [',', ',', 'ष'], ['.', '.', '।'], ['/', 'य', 'य़']
  ];

  global.PBDTyping = { passages: passages, inscript: inscript };
})(window);

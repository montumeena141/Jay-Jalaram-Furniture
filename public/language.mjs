const entries = [
  ['About','परिचय','પરિચય'],['Services','सेवाएँ','સેવાઓ'],['Our work','हमारा काम','અમારું કામ'],['Contact','संपर्क','સંપર્ક'],
  ['Workspace','कार्यस्थल','કાર્યસ્થળ'],['WORKSPACE','कार्यस्थल','કાર્યસ્થળ'],['Overview','अवलोकन','ઝાંખી'],['Estimates','अनुमान','અંદાજો'],
  ['Invoices & payments','बिल और भुगतान','બિલ અને ચુકવણીઓ'],['Business tools','व्यापार साधन','વ્યવસાય સાધનો'],['My account','मेरा खाता','મારું ખાતું'],
  ['Sign in','साइन इन','સાઇન ઇન'],['Sign out','साइन आउट','સાઇન આઉટ'],['Username','उपयोगकर्ता नाम','વપરાશકર્તા નામ'],['Password','पासवर्ड','પાસવર્ડ'],
  ['Customers','ग्राहक','ગ્રાહકો'],['Projects','प्रोजेक्ट','પ્રોજેક્ટ્સ'],['Rate library','दर सूची','દર સૂચિ'],['Materials','सामग्री','સામગ્રી'],
  ['Templates','टेम्पलेट','નમૂનાઓ'],['Formula presets','तैयार फ़ॉर्मूले','તૈયાર ફોર્મ્યુલા'],['Expenses','खर्च','ખર્ચ'],['Reports','रिपोर्ट','અહેવાલો'],
  ['Enquiries','पूछताछ','પૂછપરછ'],['Portfolio','काम की गैलरी','કામની ગેલેરી'],['Staff','कर्मचारी','કર્મચારીઓ'],['Settings','सेटिंग्स','સેટિંગ્સ'],
  ['Your workshop.','आपकी कार्यशाला।','તમારી કાર્યશાળા.'],['Prepare estimates, keep track of jobs and see what’s been paid.','अनुमान बनाएँ, काम और भुगतान देखें।','અંદાજ બનાવો અને કામ તથા ચુકવણી જુઓ.'],
  ['＋ Create estimate','＋ अनुमान बनाएँ','＋ અંદાજ બનાવો'],['View estimates','अनुमान देखें','અંદાજ જુઓ'],['← All estimates','← सभी अनुमान','← બધા અંદાજો'],
  ['New estimate','नया अनुमान','નવો અંદાજ'],['Draft','मसौदा','મુસદ્દો'],['Drafts','मसौदे','મુસદ્દા'],['Sent','भेजा गया','મોકલ્યું'],['Accepted','स्वीकृत','સ્વીકાર્યું'],
  ['Invoices','बिल','બિલો'],['Outstanding','बकाया','બાકી રકમ'],['Active projects','चालू प्रोजेक्ट','ચાલુ પ્રોજેક્ટ્સ'],['Completed projects','पूरे प्रोजेक्ट','પૂર્ણ પ્રોજેક્ટ્સ'],
  ['Add your customer and work items. We’ll calculate the total.','ग्राहक और काम की जानकारी भरें। कुल अपने आप निकलेगा।','ગ્રાહક અને કામની વિગતો ભરો. કુલ આપમેળે ગણાશે.'],
  ['Customer','ग्राहक','ગ્રાહક'],['Customer name','ग्राहक का नाम','ગ્રાહકનું નામ'],['Mobile (optional)','मोबाइल (वैकल्पिक)','મોબાઇલ (વૈકલ્પિક)'],
  ['Project name (optional)','प्रोजेक्ट का नाम (वैकल्पिक)','પ્રોજેક્ટનું નામ (વૈકલ્પિક)'],['More customer details','ग्राहक की अन्य जानकारी','ગ્રાહકની વધુ વિગતો'],
  ['Customer address','ग्राहक का पता','ગ્રાહકનું સરનામું'],['Work site address','काम की जगह का पता','કામના સ્થળનું સરનામું'],['Work description','काम का विवरण','કામનું વર્ણન'],
  ['Estimate date','अनुमान की तारीख','અંદાજની તારીખ'],['Valid through','इस तारीख तक मान्य','આ તારીખ સુધી માન્ય'],
  ['Work items','काम की मदें','કામની વસ્તુઓ'],['What are you quoting?','अनुमान किसके लिए है?','અંદાજ શેના માટે છે?'],
  ['With material','सामग्री के साथ','સામગ્રી સાથે'],['Without material','सामग्री के बिना','સામગ્રી વિના'],['With Material','सामग्री के साथ','સામગ્રી સાથે'],['Labour Only','केवल मज़दूरी','ફક્ત મજૂરી'],
  ['Item','मद','વસ્તુ'],['Width','चौड़ाई','પહોળાઈ'],['Height','ऊँचाई','ઊંચાઈ'],['Square feet','वर्ग फ़ुट','ચોરસ ફૂટ'],['Labour rate','मज़दूरी दर','મજૂરી દર'],
  ['Total labour','कुल मज़दूरी','કુલ મજૂરી'],['Material','सामग्री','સામગ્રી'],['Material quantity','सामग्री की मात्रा','સામગ્રીનું પ્રમાણ'],
  ['Material rate','सामग्री की दर','સામગ્રીનો દર'],['Material total','सामग्री का कुल','સામગ્રીનું કુલ'],['Item total','मद का कुल','વસ્તુનું કુલ'],
  ['Quantity','मात्रा','જથ્થો'],['Amount','राशि','રકમ'],['Row','पंक्ति','પંક્તિ'],['Actions','विकल्प','વિકલ્પો'],
  ['＋ Add item','＋ मद जोड़ें','＋ વસ્તુ ઉમેરો'],['ƒ Add formula','ƒ फ़ॉर्मूला जोड़ें','ƒ ફોર્મ્યુલા ઉમેરો'],['Add formula','फ़ॉर्मूला जोड़ें','ફોર્મ્યુલા ઉમેરો'],
  ['＋ Add column','＋ कॉलम जोड़ें','＋ કૉલમ ઉમેરો'],['Add column','कॉलम जोड़ें','કૉલમ ઉમેરો'],['Edit column','कॉलम बदलें','કૉલમ બદલો'],
  ['Table settings','तालिका सेटिंग्स','કોષ્ટક સેટિંગ્સ'],['Pricing layout','कीमत का प्रारूप','કિંમતનું માળખું'],['Choose a layout','प्रारूप चुनें','માળખું પસંદ કરો'],
  ['Measurement units','माप की इकाइयाँ','માપના એકમો'],['Decimal feet','दशमलव फ़ुट','દશાંશ ફૂટ'],['Feet:inches','फ़ुट:इंच','ફૂટ:ઇંચ'],['Inches','इंच','ઇંચ'],
  ['Millimetres','मिलीमीटर','મિલીમીટર'],['Centimetres','सेंटीमीटर','સેન્ટિમીટર'],['Metres','मीटर','મીટર'],['Manage columns','कॉलम सँभालें','કૉલમ ગોઠવો'],
  ['Table view','तालिका दृश्य','કોષ્ટક દૃશ્ય'],['Card view','कार्ड दृश्य','કાર્ડ દૃશ્ય'],['Undo','पूर्ववत करें','પાછું ફેરવો'],['Redo','फिर करें','ફરી કરો'],
  ['Summary','सारांश','સારાંશ'],['Items','मदें','વસ્તુઓ'],['Transport','परिवहन','પરિવહન'],['Discount','छूट','છૂટ'],['Tax','कर','કર'],['Advance','अग्रिम','અગાઉની રકમ'],['Balance due','बकाया राशि','બાકી રકમ'],
  ['Add discount, tax or other charges','छूट, कर या अन्य शुल्क जोड़ें','છૂટ, કર અથવા અન્ય ખર્ચ ઉમેરો'],['Transport charge','परिवहन शुल्क','પરિવહન ખર્ચ'],['Estimate discount','अनुमान पर छूट','અંદાજ પર છૂટ'],
  ['Tax rate (%)','कर दर (%)','કર દર (%)'],['Advance received','प्राप्त अग्रिम','મળેલી અગાઉની રકમ'],['Prices include tax','कीमतों में कर शामिल है','કિંમતમાં કર સામેલ છે'],
  ['Notes and print settings','नोट और प्रिंट सेटिंग्स','નોંધ અને પ્રિન્ટ સેટિંગ્સ'],['Rounding','पूर्णांकन','રાઉન્ડિંગ'],['Print style','प्रिंट शैली','પ્રિન્ટ શૈલી'],
  ['Notes','नोट','નોંધ'],['Terms','शर्तें','શરતો'],['Estimate total','अनुमान का कुल','અંદાજનું કુલ'],['New draft','नया मसौदा','નવો મુસદ્દો'],
  ['Saved','सहेजा गया','સાચવ્યું'],['Saving…','सहेज रहे हैं…','સાચવી રહ્યા છીએ…'],['Changes pending…','बदलाव बाकी हैं…','ફેરફારો બાકી છે…'],['Unsaved draft','मसौदा सहेजा नहीं गया','મુસદ્દો સાચવ્યો નથી'],
  ['Save draft','मसौदा सहेजें','મુસદ્દો સાચવો'],['Preview / PDF','पूर्वावलोकन / PDF','પૂર્વદર્શન / PDF'],['More actions','और विकल्प','વધુ વિકલ્પો'],['Issue estimate','अनुमान जारी करें','અંદાજ જારી કરો'],
  ['Column name','कॉलम का नाम','કૉલમનું નામ'],['What goes in this column?','इस कॉलम में क्या होगा?','આ કૉલમમાં શું આવશે?'],['Text','टेक्स्ट','લખાણ'],['Number','संख्या','સંખ્યા'],
  ['Amount ₹','राशि ₹','રકમ ₹'],['ƒ Formula','ƒ फ़ॉर्मूला','ƒ ફોર્મ્યુલા'],['How should this calculate?','इसकी गणना कैसे हो?','આની ગણતરી કેવી રીતે કરવી?'],
  ['First column','पहला कॉलम','પહેલો કૉલમ'],['Second column','दूसरा कॉलम','બીજો કૉલમ'],['Operation','गणना का प्रकार','ગણતરીનો પ્રકાર'],['Select a column','कॉलम चुनें','કૉલમ પસંદ કરો'],
  ['× Multiply','× गुणा','× ગુણાકાર'],['+ Add','+ जोड़','+ સરવાળો'],['− Subtract','− घटाव','− બાદબાકી'],['÷ Divide','÷ भाग','÷ ભાગાકાર'],
  ['Choose columns and an operation.','कॉलम और गणना चुनें।','કૉલમ અને ગણતરી પસંદ કરો.'],['Write an expression','फ़ॉर्मूला लिखें','ફોર્મ્યુલા લખો'],['Expression','फ़ॉर्मूला','ફોર્મ્યુલા'],
  ['Use this column for the estimate total','अनुमान के कुल के लिए यह कॉलम इस्तेमाल करें','અંદાજના કુલ માટે આ કૉલમ વાપરો'],['Column settings','कॉलम सेटिंग्स','કૉલમ સેટિંગ્સ'],
  ['Save column','कॉलम सहेजें','કૉલમ સાચવો'],['Close','बंद करें','બંધ કરો'],['Delete column','कॉलम हटाएँ','કૉલમ કાઢો'],['Override','मान बदलें','મૂલ્ય બદલો'],
  ['Reset','रीसेट','રીસેટ'],['Duplicate','नकल बनाएँ','નકલ બનાવો'],['Delete','हटाएँ','કાઢો'],['Search','खोजें','શોધો'],
  ['Furniture made','बना हुआ फ़र्नीचर','બનાવેલું ફર્નિચર'],['for your home.','आपके घर के लिए।','તમારા ઘર માટે.'],['VADODARA, GUJARAT','वडोदरा, गुजरात','વડોદરા, ગુજરાત'],
  ['Call us','फ़ोन करें','ફોન કરો'],['Design inspiration','डिज़ाइन प्रेरणा','ડિઝાઇન પ્રેરણા'],['Tell us what you’re planning.','अपनी योजना हमें बताएँ।','તમારી યોજના જણાવો.'],
  ['Your name','आपका नाम','તમારું નામ'],['Mobile number','मोबाइल नंबर','મોબાઇલ નંબર'],['Send enquiry','पूछताछ भेजें','પૂછપરછ મોકલો'],
  ['Appearance','दिखावट','દેખાવ'],['Light','लाइट','લાઇટ'],['Dark','डार्क','ડાર્ક'],['System','सिस्टम','સિસ્ટમ'],['Language','भाषा','ભાષા'],['Install app','ऐप इंस्टॉल करें','એપ ઇન્સ્ટોલ કરો'],
  ['Open your browser menu and choose Install app or Add to Home Screen.','ब्राउज़र का मेनू खोलें और ऐप इंस्टॉल करें या होम स्क्रीन पर जोड़ें।','બ્રાઉઝરનું મેનુ ખોલીને એપ ઇન્સ્ટોલ કરો અથવા હોમ સ્ક્રીન પર ઉમેરો.'],
  ['Appearance and language','दिखावट और भाषा','દેખાવ અને ભાષા'],['Save as template','टेम्पलेट के रूप में सहेजें','નમૂના તરીકે સાચવો'],
  ['Edit','बदलें','બદલો'],['Insert above','ऊपर जोड़ें','ઉપર ઉમેરો'],['Insert below','नीचे जोड़ें','નીચે ઉમેરો'],['Move up','ऊपर ले जाएँ','ઉપર ખસેડો'],['Move down','नीचे ले जाएँ','નીચે ખસેડો'],['Row note','पंक्ति का नोट','પંક્તિની નોંધ'],
  ['Column type','कॉलम का प्रकार','કૉલમનો પ્રકાર'],['Default value','डिफ़ॉल्ट मान','મૂળભૂત મૂલ્ય'],['Required when issuing','जारी करते समय ज़रूरी','જારી કરતી વખતે જરૂરી'],['Hide in editor','एडिटर में छिपाएँ','એડિટરમાં છુપાવો'],
  ['Show in print','प्रिंट में दिखाएँ','પ્રિન્ટમાં બતાવો'],['Formula decimal places','फ़ॉर्मूले के दशमलव स्थान','ફોર્મ્યુલાનાં દશાંશ સ્થાનો'],['Column used for line subtotal','मद के कुल का कॉलम','વસ્તુના કુલ માટેનો કૉલમ'],
  ['Tax (included)','कर (शामिल)','કર (સામેલ)'],['Landscape A4','आड़ा A4','આડું A4'],['Billed this month','इस महीने के बिल','આ મહિનાનાં બિલ'],
  ['Monthly billed amounts','महीनेवार बिल की रकम','મહિના પ્રમાણે બિલની રકમ'],['No estimates found','कोई अनुमान नहीं मिला','કોઈ અંદાજ મળ્યો નહીં'],
  ['Create an estimate or adjust your search.','अनुमान बनाएँ या खोज बदलें।','અંદાજ બનાવો અથવા શોધ બદલો.'],['Search estimates','अनुमान खोजें','અંદાજ શોધો']
];
const dictionary=new Map(entries.map(([en,hi,gu])=>[en,{hi,gu}]));
const originals=new WeakMap();
const pageLanguage=document.documentElement.lang;
export function language() {
  const saved=localStorage.getItem('jj-language');
  return ['en','hi','gu'].includes(saved)?saved:pageLanguage;
}
export function translate(text) {
  return dictionary.get(text)?.[language()]??text;
}
export function localize(root=document) {
  document.documentElement.lang=language();
  for (const element of root.querySelectorAll('label,button,summary,option,legend,a,h1,h2,h3,strong,th,dt,span,p,small,em,figcaption,output')) {
    if (element.closest('.paper,[data-user-text],td:not(#editor td),.row-note')) continue;
    if (element.tagName==='OPTION' && !element.hasAttribute('value')) element.setAttribute('value',element.value);
    for (const node of element.childNodes) {
      if (node.nodeType!==3) continue;
      const previous=originals.get(node);
      const raw=previous&&previous.rendered===node.data?previous.raw:node.data;
      const key=raw.trim();
      const translated=translate(key);
      const rendered=key?raw.replace(key,()=>translated):raw;
      if (node.data!==rendered) node.data=rendered;
      if (dictionary.has(key)) originals.set(node,{raw,rendered});
    }
  }
}


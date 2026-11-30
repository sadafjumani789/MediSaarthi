"""Server-side explanations and Q&A in en / hi / gu / mr. Built only from confirmed structured data."""
import re
import ocr

SLOTS = ("morning", "afternoon", "night")

L = {
 "en": dict(slots=("in the morning", "in the afternoon", "at night"), and_="and",
    food={"after": "after food", "before": "before food", "empty": "on an empty stomach"},
    take="Take {med} {when}{food}.", days="Continue for {n} days.",
    no_schedule="The schedule for {med} is not clear. Please ask your doctor or pharmacist.",
    warn={"dosage_mismatch": "Warning: the pack you bought has a different strength from the prescription. Please ask your pharmacist or doctor before taking it.",
          "missing": "This medicine was not found among the medicines you bought. Please check with your pharmacist.",
          "uncertain": "A possible match was detected, but the medicine's strength or formulation could not be verified. Please confirm these details with your pharmacist before relying on this information."},
    intro="Here is your medicine plan.", when_take="{slot}, take: {items}.", none_slot="No medicine is scheduled {slot}.",
    missed="If you forgot a dose, do not take a double dose on your own. Please ask your pharmacist or doctor what to do.",
    fallback="I can answer questions about your confirmed prescription, like: which medicine after breakfast? For anything else, please ask your pharmacist or doctor."),
 "hi": dict(slots=("सुबह", "दोपहर में", "रात में"), and_="और",
    food={"after": "खाने के बाद", "before": "खाने से पहले", "empty": "खाली पेट"},
    take="{med} {when}{food} लें।", days="{n} दिन तक जारी रखें।",
    no_schedule="{med} का समय स्पष्ट नहीं है। कृपया डॉक्टर या फार्मासिस्ट से पूछें।",
    warn={"dosage_mismatch": "सावधान: आपकी खरीदी हुई दवा की मात्रा प्रिस्क्रिप्शन से अलग है। लेने से पहले कृपया फार्मासिस्ट या डॉक्टर से पूछें।",
          "missing": "यह दवा आपकी खरीदी हुई दवाओं में नहीं मिली। कृपया फार्मासिस्ट से जाँच करें।",
          "uncertain": "दवा का संभावित मिलान मिला है, लेकिन उसकी मात्रा या फॉर्मूलेशन की पुष्टि नहीं हो सकी। इस जानकारी पर भरोसा करने से पहले कृपया फार्मासिस्ट से पुष्टि करें।"},
    intro="यह आपकी दवाओं की योजना है।", when_take="{slot} ये दवाएँ लें: {items}।", none_slot="{slot} कोई दवा निर्धारित नहीं है।",
    missed="अगर आप खुराक भूल गए हैं, तो खुद से दोगुनी खुराक न लें। कृपया फार्मासिस्ट या डॉक्टर से पूछें।",
    fallback="मैं आपके पुष्टि किए गए प्रिस्क्रिप्शन के बारे में बता सकता हूँ, जैसे नाश्ते के बाद कौन सी दवा लूँ। बाकी बातों के लिए कृपया फार्मासिस्ट या डॉक्टर से पूछें।"),
 "gu": dict(slots=("સવારે", "બપોરે", "રાત્રે"), and_="અને",
    food={"after": "જમ્યા પછી", "before": "જમતા પહેલાં", "empty": "ખાલી પેટે"},
    take="{med} {when}{food} લો.", days="{n} દિવસ સુધી ચાલુ રાખો.",
    no_schedule="{med} નો સમય સ્પષ્ટ નથી. કૃપા કરીને ડૉક્ટર અથવા ફાર્માસિસ્ટને પૂછો.",
    warn={"dosage_mismatch": "સાવચેતી: તમે ખરીદેલી દવાની માત્રા પ્રિસ્ક્રિપ્શન કરતાં અલગ છે. લેતા પહેલાં કૃપા કરીને ફાર્માસિસ્ટ અથવા ડૉક્ટરને પૂછો.",
          "missing": "આ દવા તમે ખરીદેલી દવાઓમાં મળી નથી. કૃપા કરીને ફાર્માસિસ્ટ પાસે તપાસ કરાવો.",
          "uncertain": "દવાની સંભવિત મેળવણી મળી છે, પરંતુ તેની માત્રા અથવા ફોર્મ્યુલેશનની ખાતરી થઈ શકી નથી. આ માહિતી પર આધાર રાખતા પહેલાં કૃપા કરીને ફાર્માસિસ્ટ પાસે પુષ્ટિ કરાવો."},
    intro="આ તમારી દવાઓની યોજના છે.", when_take="{slot} આ દવાઓ લો: {items}.", none_slot="{slot} કોઈ દવા નિર્ધારિત નથી.",
    missed="જો તમે ડોઝ ભૂલી ગયા હો, તો જાતે બમણો ડોઝ ન લો. કૃપા કરીને ફાર્માસિસ્ટ અથવા ડૉક્ટરને પૂછો.",
    fallback="હું તમારી પુષ્ટિ કરેલી પ્રિસ્ક્રિપ્શન વિશે કહી શકું, જેમ કે નાસ્તા પછી કઈ દવા લેવી. બીજી બાબતો માટે કૃપા કરીને ફાર્માસિસ્ટ અથવા ડૉક્ટરને પૂછો."),
 "mr": dict(slots=("सकाळी", "दुपारी", "रात्री"), and_="आणि",
    food={"after": "जेवणानंतर", "before": "जेवणाआधी", "empty": "रिकाम्या पोटी"},
    take="{med} {when}{food} घ्या.", days="{n} दिवस चालू ठेवा.",
    no_schedule="{med} ची वेळ स्पष्ट नाही. कृपया डॉक्टर किंवा फार्मासिस्टना विचारा.",
    warn={"dosage_mismatch": "सावधान: तुम्ही खरेदी केलेल्या औषधाची मात्रा प्रिस्क्रिप्शनपेक्षा वेगळी आहे. घेण्यापूर्वी कृपया फार्मासिस्ट किंवा डॉक्टरांना विचारा.",
          "missing": "हे औषध तुम्ही खरेदी केलेल्या औषधांमध्ये सापडले नाही. कृपया फार्मासिस्टकडे तपासा.",
          "uncertain": "औषधाचा संभाव्य मेळ आढळला आहे, परंतु त्याची मात्रा किंवा फॉर्म्युलेशन निश्चित करता आलेले नाही. या माहितीवर अवलंबून राहण्यापूर्वी कृपया फार्मासिस्टकडून खात्री करून घ्या."},
    intro="ही तुमच्या औषधांची योजना आहे.", when_take="{slot} ही औषधे घ्या: {items}.", none_slot="{slot} कोणतेही औषध ठरलेले नाही.",
    missed="डोस विसरलात तर स्वतःहून दुप्पट डोस घेऊ नका. कृपया फार्मासिस्ट किंवा डॉक्टरांना विचारा.",
    fallback="मी तुमच्या पुष्टी केलेल्या प्रिस्क्रिप्शनबद्दल सांगू शकतो, उदा. नाश्त्यानंतर कोणते औषध घ्यावे. इतर गोष्टींसाठी कृपया फार्मासिस्ट किंवा डॉक्टरांना विचारा."),
}

KEYS = {
 "morning": ["breakfast", "morning", "सुबह", "सवेरे", "नाश्त", "સવાર", "નાસ્તા", "सकाळ"],
 "afternoon": ["lunch", "afternoon", "noon", "दोपहर", "लंच", "બપોર", "લંચ", "दुपार"],
 "night": ["dinner", "night", "evening", "bedtime", "रात", "डिनर", "शाम", "રાત", "ડિનર", "સાંજ", "रात्र", "संध्या"],
}
MISSED = ["forgot", "forget", "missed", "भूल", "ભૂલ", "विसर"]
ALIASES = {m["name"]: [a.lower() for a in m["aliases"]] for m in ocr.MEDS}


def _cap(s):
    return s[:1].upper() + s[1:]


def lang_of(lang):
    return lang if lang in L else "en"


def label(i):
    return " ".join(x for x in (i.get("name"), i.get("strength")) if x)


def explain_item(i, lang):
    t = L[lang_of(lang)]
    p = i.get("pattern") or [0, 0, 0]
    parts = [w + (f" ({n}×)" if n > 1 else "") for w, n in zip(t["slots"], p) if n]
    if not parts:
        return t["no_schedule"].format(med=label(i))
    food = t["food"].get(i.get("food"))
    txt = t["take"].format(med=label(i), when=f" {t['and_']} ".join(parts), food=f", {food}" if food else "")
    if i.get("days"):
        txt += " " + t["days"].format(n=i["days"])
    w = t["warn"].get(i.get("status"))
    return txt + (" " + w if w else "")


def explain(items, lang):
    out = [{"id": i["id"], "text": explain_item(i, lang)} for i in items]
    return {"text": " ".join([L[lang_of(lang)]["intro"]] + [o["text"] for o in out]), "items": out}


def _mentions(ql, i):
    name = (i.get("name") or "").lower()
    if name and name in ql: return True
    if any(a in ql for a in ALIASES.get(i.get("name"), [])): return True
    return any(ocr.ratio(w, name) >= 0.85 for w in re.findall(r"[a-z]{4,}", ql)) if name else False


def ask(q, items, lang):
    t, ql = L[lang_of(lang)], (q or "").lower()
    if any(k in ql for k in MISSED):
        return t["missed"]
    named = [i for i in items if _mentions(ql, i)]
    if named:
        return " ".join(explain_item(i, lang) for i in named)
    for idx, slot in enumerate(SLOTS):
        if any(k in ql for k in KEYS[slot]):
            sel = [i for i in items if (i.get("pattern") or [0, 0, 0])[idx]]
            if not sel:
                return t["none_slot"].format(slot=_cap(t["slots"][idx]))
            names = ", ".join(label(i) + (f" ({t['food'][i['food']]})" if i.get("food") else "") for i in sel)
            return t["when_take"].format(slot=_cap(t["slots"][idx]), items=names)
    return t["fallback"]

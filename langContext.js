// langContext.js
import React, { createContext, useContext, useEffect, useState } from "react";
import { tCore, getLanguage, setLanguage, initLanguage } from "./lang";

const LanguageContext = createContext({
  lang: "en",
  setLang: async (_code) => {},
  t: (key) => key,
});

export const LanguageProvider = ({ children }) => {
  const [lang, setLangState] = useState("en");

  useEffect(() => {
    const init = async () => {
      await initLanguage();
      const current = getLanguage();
      setLangState(current);
    };
    init();
  }, []);

  const setLang = async (code) => {
    await setLanguage(code);    // AsyncStorage + currentLang
    setLangState(code);         // React state -> re-render
  };

  const t = (key) => tCore(key, lang);

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);

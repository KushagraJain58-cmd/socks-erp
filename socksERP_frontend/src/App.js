
import React from "react";
import AppContextProvider from "./context/AppContextProvider";

import RouteApp from "./routes/RouteApp";
import { AppProvider } from "./context/AppContext";



function App() {

  return (
    <AppContextProvider>
      <AppProvider>
    {/* all routes in RouteApp component */}
      <RouteApp />
      </AppProvider>
    </AppContextProvider>
  );
}

export default App;
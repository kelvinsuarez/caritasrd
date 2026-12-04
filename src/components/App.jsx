import { Route, Routes } from 'react-router-dom';
import { useState } from 'react';
import EventModal from "./EventModal";

import Header from './Header.jsx';
import Home from './Home.jsx';
import Services from './Services.jsx';
import Gallery from './Gallery.jsx';
import About from './About.jsx';
import Contact from "./Contact";
import FormReservation from './FormReservation.jsx';
import FormCotization from './FormCotization.jsx';
import Footer from './Footer.jsx';
import AdminLogin from "./AdminLogin";
import AdminDashboard from "./AdminDashboard";

import '../index.css';

function App() {
  const [reservationOpen, setReservationOpen] = useState(false);
  const [cotizationOpen, setCotizationOpen] = useState(false);
  const [reservationInitialData, setReservationInitialData] = useState(null);


const handleReserveFromQuotation = (quotationData) => {
  setReservationInitialData(quotationData);
  setCotizationOpen(false);
  setReservationOpen(true);
};


  
 
const openReservation = () => {
  setReservationInitialData(null);
  setReservationOpen(true);
};

const closeReservation = () => {
  setReservationOpen(false);
  setReservationInitialData(null);
};


    const openCotization = () => {
    setCotizationOpen(true);
    };

    const closeCotization = () => {
    setCotizationOpen(false);
    };

    
  
 return (
  <div className="App">
    <div className="root">

      <Header
        openReservation={openReservation}
        openCotization={openCotization}
      />

      <Routes>
        <Route
          path="/"
          element={
            <Home
              openReservation={openReservation}
              openCotization={openCotization}
            />
          }
        />

        <Route
          path="/services"
          element={
            <Services
              openCotization={openCotization}
            />
          }
        />

        <Route
          path="/gallery"
          element={<Gallery />}
        />

        <Route
          path="/info"
          element={
            <About
              openReservation={openReservation}
            />
          }
        />
        
        <Route
          path="/contact"
          element={
            <Contact
              openReservation={openReservation}
              openCotization={openCotization}
            />
          }
        />

        <Route
          path="/admin"
          element={
            <AdminLogin
              onLogin={() => {
              window.location.href = "/admin/dashboard";
              }}
            />
          }
        />

        <Route
          path="/admin/dashboard"
          element={<AdminDashboard />}
        />

      </Routes>

      <Footer />
      
      {/* MODAL PARA AGENDAR EVENTOS */}
      <EventModal
        isOpen={reservationOpen}
        onClose={closeReservation}
        title="¡Organicemos tu fiesta!"
        subtitle="Completa los detalles y prepararemos tu solicitud de reserva."
      >
        <FormReservation initialData={reservationInitialData} />
      </EventModal>

      {/* MODAL PARA COTIZAR EVENTOS */}
      <EventModal
        isOpen={cotizationOpen}
        onClose={closeCotization}
        title="¡Hagamos realidad tu celebración! 🎨💕"
        subtitle="Personaliza tus servicios y descubre el presupuesto estimado de tu evento."
      >
        <FormCotization onReserve={handleReserveFromQuotation} />
      </EventModal>


    </div>
  </div>
);
}

export default App;
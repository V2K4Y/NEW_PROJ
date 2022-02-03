import './App.css';
import React, { Component } from 'react'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import LandingPageHome from './pages/homepage/mobile/LandingPageHome';
import DesktopGibbonLandingPageHome from './pages/homepage/desktop/DesktopGibbonLandingPageHome';
import MobileLandingPageFormSubmitted from './pages/homepage/mobile/LandingPageFormSubmitted';
import DesktopLandingPageFormSubmitted from './pages/general_components/desktop/DesktopLandingPageFormSubmitted';
import DesktopCoachingLandingPageHome from './pages/coaching/desktop/DesktopCoachingLandingPageHome'

class App extends Component {
  constructor() {
    super();
    this.state = {
      width: window.innerWidth,
    };
  }

  componentWillMount() {
    window.addEventListener('resize', this.handleWindowSizeChange);
  }

  componentWillUnmount() {
    window.removeEventListener('resize', this.handleWindowSizeChange);
  }

  handleWindowSizeChange = () => {
    this.setState({ width: window.innerWidth });
  };

  render() {
    const { width } = this.state;
    const isMobile = width <= 992;

    if (isMobile) {
      return (
        <Router>
          <Routes>
            <Route path='/' element={<LandingPageHome />} />
            <Route path='/submitted' element={<MobileLandingPageFormSubmitted />} />
          </Routes>
        </Router>
      );
    } else {
      return (
        <Router>
          <Routes>
            <Route path='/' element={<DesktopGibbonLandingPageHome />} />
            <Route path='/submitted' element={<DesktopLandingPageFormSubmitted />} />
            <Route path='/coaching' element={<DesktopCoachingLandingPageHome />} />
          </Routes>
        </Router>
      );
    }
  }
}

export default App;


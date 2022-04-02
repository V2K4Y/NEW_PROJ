import Header from "../../general_components/mobile/Header";
import './SchoolLandingPageHome.css';
import SchoolBookDemo from './SchoolBookDemo';

function SchoolLandingPageHome() {
    return (
        <div className="container-fluid school_home_container">
            <Header />
            <SchoolBookDemo />
        </div>
    )
}

export default SchoolLandingPageHome;

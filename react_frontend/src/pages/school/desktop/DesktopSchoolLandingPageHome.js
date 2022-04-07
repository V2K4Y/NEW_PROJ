import DesktopHeader from '../../general_components/desktop/DesktopHeader';
import './DesktopSchoolLandingPageHome.css';
import DesktopSchoolBookDemo from './DesktopSchoolBookDemo';

function DesktopSchoolLandingPageHome() {
    return (
        <div className="container-fluid school_home_container">
            <DesktopHeader />
            <DesktopSchoolBookDemo />
        </div>

    )
}

export default DesktopSchoolLandingPageHome

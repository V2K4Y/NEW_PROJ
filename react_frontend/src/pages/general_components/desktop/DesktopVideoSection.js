import DesktopCoachingFormPopupButton from '../../coaching/desktop/DesktopCoachingFormPopupButton'
import Card from 'react-bootstrap/Card'
import VideoImg from '../../../assets/video_img.png'
import './DesktopVideoSection.css'

const path_name = window.location.pathname

function DesktopVideoSection() {

    return (
        <div className="row expert_button_container">
            <div className="col-12">
                <a href="#getStarted" style={{ textDecoration: "none", marginTop: "-2%", marginBottom: "-2%", display: path_name === '/' ? 'block' : 'none' }}>
                    <div className="desktop_get_started_container">
                        <div className="desktop_get_started_text">Get Started</div>
                    </div>
                </a>
                <div className="desktop_get_started_container" style={{display: path_name === '/' ? 'none' : 'block' }}>
                    <DesktopCoachingFormPopupButton
                        button_style_css="desktop_get_started_text"
                        button_border_radius="0" />
                </div>
                {/* video section is hidden beacuse of delay in videos release */}
                <Card className="desktop_video_card_container">
                    <p className="desktop_video_heading1" style={{ display: "none" }}>Gibbon Explained in a Few Minutes</p>
                    <Card.Img src={VideoImg} alt='video' className="desktop_video_main" />
                </Card>
            </div>
        </div>
    )
}

export default DesktopVideoSection

import Card from 'react-bootstrap/Card';
import VideoImg from '../../../assets/video_img.png';
import './VedioSection.css';


function VedioSection() {
    return (
        <div className="row">
            <div className="video_section col-12">
                <div className="expert_started_container">
                    <a href="#get_started"><div className="get_started_text" >Get Started</div></a>
                </div>
                {/* display:"none" because video yet to be released */}
                <p style={{ fontSize: "5.2vw", display: "none" }} >Gibbon Explained in a Few Minutes</p>
                <Card.Img src={VideoImg} alt='video_img' style={{ display: "none" }} />
            </div>
        </div >
    )
}

export default VedioSection

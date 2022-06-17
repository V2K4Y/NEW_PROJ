import Carousel from 'react-bootstrap/Carousel'
import './CoachingEducators.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(jpg|jpe?g|svg)$/));

function CoachingEducators() {
    return (
        <div id="educators" className="row">
            <div className="col-12">
                <p className="coaching_educators_heading">Made For Educators <span style={{ color: "#020202" }}>At All Level</span></p>
                <Carousel indicators={true} interval={3000}>
                    <Carousel.Item>
                        <div className="educators_img">
                            <img className="d-block w-100 carousel_img" loading="lazy" src={images['teacher_laptop.jpg'].default} alt="teacher" />
                        </div>
                        <div className="educators_content_container">
                            <p className="coaching_educators_card_heading1">Teacher</p>
                            <p className="coaching_educators_card_heading2">Enhance your Student’s Cognitive Abilities through our E-learning material and increase the productivity of your Teachers.</p>
                        </div>
                    </Carousel.Item>
                    <Carousel.Item>
                        <div className="educators_img">
                            <img className="d-block w-100 carousel_img" loading="lazy" src={images['admin_laptop.jpg'].default} alt="admin" />
                        </div>
                        <div className="educators_content_container">
                            <p className="coaching_educators_card_heading1">Administrator</p>
                            <p className="coaching_educators_card_heading2">Whether a Coaching or a School, our Online Classes can exponentially increase your admissions.</p>
                        </div>
                    </Carousel.Item>
                    <Carousel.Item>
                        <div className="educators_img">
                            <img className="d-block w-100 carousel_img" loading="lazy" src={images['principal_laptop.jpg'].default} alt="principal" />
                        </div>
                        <div className="educators_content_container">
                            <p className="coaching_educators_card_heading1">Principal</p>
                            <p className="coaching_educators_card_heading2">Enhance your Student’s Cognitive Abilities through our E-learning material and increase the productivity of your Teachers.</p>
                        </div>
                    </Carousel.Item>
                    <Carousel.Item>
                        <div className="educators_img">
                            <img className="d-block w-100 carousel_img" loading="lazy" src={images['manager_laptop.jpg'].default} alt="manager" />
                        </div>
                        <div className="educators_content_container">
                            <p className="coaching_educators_card_heading1">Manager</p>
                            <p className="coaching_educators_card_heading2">Take your brand name to the next level and transform education. Don’t let your institute miss out on E-learning.</p>
                        </div>
                    </Carousel.Item>
                </Carousel>
            </div>
        </div>
    )
}

export default CoachingEducators


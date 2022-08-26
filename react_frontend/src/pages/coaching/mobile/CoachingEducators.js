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
                <p className="coaching_educators_heading"> Designed for Educators <span style={{ color: "#020202" }}>of All Levels</span></p>
                <Carousel indicators={true} interval={3000}>
                    <Carousel.Item>
                        <div className="educators_img">
                            <img className="d-block w-100 carousel_img" loading="lazy" src={images['teacher_laptop.jpg'].default} alt="teacher" />
                        </div>
                        <div className="educators_content_container">
                            <p className="coaching_educators_card_heading1">Teacher</p>
                            <p className="coaching_educators_card_heading2">You can improve your students' cognitive abilities and thus their success rate using our E-Learning material. </p>
                        </div>
                    </Carousel.Item>
                    <Carousel.Item>
                        <div className="educators_img">
                            <img className="d-block w-100 carousel_img" loading="lazy" src={images['admin_laptop.jpg'].default} alt="admin" />
                        </div>
                        <div className="educators_content_container">
                            <p className="coaching_educators_card_heading1">Administrator</p>
                            <p className="coaching_educators_card_heading2"> Whether a Coaching or a School, automate your operations to exponentially increase your admissions , and free up your staff's time..</p>
                        </div>
                    </Carousel.Item>
                    <Carousel.Item>
                        <div className="educators_img">
                            <img className="d-block w-100 carousel_img" loading="lazy" src={images['principal_laptop.jpg'].default} alt="principal" />
                        </div>
                        <div className="educators_content_container">
                            <p className="coaching_educators_card_heading1">Principal</p>
                            <p className="coaching_educators_card_heading2">Using our E-Learning material, you can improve your students' cognitive abilities while also increasing the productivity of your teachers.</p>
                        </div>
                    </Carousel.Item>
                    <Carousel.Item>
                        <div className="educators_img">
                            <img className="d-block w-100 carousel_img" loading="lazy" src={images['manager_laptop.jpg'].default} alt="manager" />
                        </div>
                        <div className="educators_content_container">
                            <p className="coaching_educators_card_heading1">Manager</p>
                            <p className="coaching_educators_card_heading2">Take your Brand to the next-level & revolutionize the education sector. Don't let your Institute fall behind in terms of E-Learning..</p>
                        </div>
                    </Carousel.Item>
                </Carousel>
            </div>
        </div>
    )
}

export default CoachingEducators


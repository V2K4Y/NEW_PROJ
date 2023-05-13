import { Component } from 'react';
import './GibbonBookDemo.css';
import $ from 'jquery';
import { BsArrowUp } from "react-icons/bs";
import PPCFormModal from '../../ppc/mobile/ppc_form_modal/PPCFormModal';

//https://codepen.io/hi-im-si/pen/ALgzqo:-refer here to know more about below code.
class TxtRotate {
    constructor(element, data_rotate, period) {
        this.data_rotate = data_rotate;
        this.element = element;
        this.loop_num = 0;
        this.period = parseInt(period);
        this.txt = '';
        this.tick();
        this.is_deleting = false;
    }
    tick() {
        let i = this.loop_num % this.data_rotate.length;
        let full_txt = this.data_rotate[i];

        if (this.is_deleting) {
            this.txt = full_txt.substring(0, this.txt.length - 1);
        } else {
            this.txt = full_txt.substring(0, this.txt.length + 1);
        }

        this.element.innerHTML = '<span class="wrap">' + this.txt + '</span>';

        let delta = 300 - Math.random() * 100;

        if (this.is_deleting) { delta /= 2; }

        if (!this.is_deleting && this.txt === full_txt) {
            delta = this.period;
            this.is_deleting = true;
        } else if (this.is_deleting && this.txt === '') {
            this.is_deleting = false;
            this.loop_num++;
            delta = 500;
        }

        setTimeout(() => {
            this.tick();
        }, delta);
    }
}

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|gif|svg)$/));
const images2 = importAll(require.context('../desktop/desktop_book_demo/assets', false, /\.(png|jpe?g|gif|svg)$/));

const IMAGE_CHANGE_GROUP = [
    images['mobile_book_demo_1.png'].default,
    images['mobile_book_demo_2.png'].default,
    images['mobile_book_demo_3.png'].default,
    images['mobile_book_demo_4.png'].default,
    images['mobile_book_demo_5.png'].default
]

// When the user scrolls down 20px from the top of the document, show the button
window.onscroll = function() {scrollFunction()};

function scrollFunction() {
  if (document.body.scrollTop > 20 || document.documentElement.scrollTop > 20) {
   $(".fixed_top_arrow").css("display","block")
  } else {
    $(".fixed_top_arrow").css("display","none");
  }
}
class GibbonBookDemo extends Component {
    constructor(props) {
        super(props)
        this.state = {
            image_counter_idx: 0,
            toggle_ppc_form_modal: false
        }
    }

    componentDidMount() {
        let elements = document.getElementsByClassName('txt-rotate');
        for (let i = 0; i < elements.length; i++) {
            let data_rotate = elements[i].getAttribute('data_rotate_array');
            let period = elements[i].getAttribute('data_period');
            if (data_rotate) {
                new TxtRotate(elements[i], JSON.parse(data_rotate), period);
            }
        }
        this.image_animate_interval = setInterval(() => {
            let current_idx = this.state.image_counter_idx;
            this.setState({ image_counter_idx: current_idx + 1 });
        }, 1200);
    }

    componentWillUnmount() {
        clearInterval(this.image_animate_interval);
    }

    togglePPCModalForm = () => {
        this.setState({ toggle_ppc_form_modal: !this.state.toggle_ppc_form_modal });
    }

    render() {
        return (
            //id="on_top" onclick makes page jump to top of page .
            <div className="row mobile_book_demo_banner" id="on_top">
                <div className="col-12">
                    <div className="book_demo_heading_container">
                        <div className="book_demo_heading_static">Get Online-Ready <br />
                        <span className="book_demo_underline">Educational Platform</span> <span> for </span><br/>
                            <span className="txt-rotate book_demo_heading_dynamic" data_period="2000" data_rotate_array='[ "CREATORS", "EDUCATORS", "INSTITUTES", "SCHOOLS" ]'></span>
                        </div>
                        <div className="book_demo_heading_static">in 30 Minutes</div>
                    </div>
                    {
                        window.location.pathname === '/' ?
                            <div>
                                <div className="book_demo_top_content">Create Video Courses, Conduct LIVE <br /> Classes  & much more.</div>
                                <div className="row  mobile_book_demo_img_div">
                                    <div className="col-12" >
                                        <img className='w-100' src={IMAGE_CHANGE_GROUP[(this.state.image_counter_idx) % IMAGE_CHANGE_GROUP.length]} alt='brand' loading="lazy"></img>
                                    </div>
                                </div>
                            </div>
                            :
                            <div className="book_demo_increase_revenue">Increase Revenue by <span style={{ color: '#F0512C' }}>25X</span></div>
                    }
                    <div className="book_demo_mob_container">
                        {
                            window.location.pathname === '/' ? <a href="#get_started" className="book_demo_mob_text">Book A Free Demo</a>
                            :
                            <div onClick={() => { this.togglePPCModalForm() }} className="book_demo_mob_text">Book A Free Demo</div>
                        }
                    </div>
                    {/* Clicking an anchor with href="#" will move the scroll position to the top. */}
                    <a href="#on_top" className="fixed_top_arrow">Top<br /><BsArrowUp className="fixed_top_arrow_icon" /></a>
                    <div className="review_container">
                        <img src={images2['partners_img.png'].default} alt='partners_img' loading='lazy' style={{ width: '80%' }} />
                        <div className='homepage_review'>
                            <img src={images2['star-animation.gif'].default} alt='star_animation' loading='lazy' style={{ width: '43%'}} />
                            <span className='review_txt' style={{ fontWeight: '700', fontSize: '3.5vw', textAlign:'center', marginLeft: '2px'}}>4.8 from 2000+ Reviews</span>
                        </div>
                    </div>
                </div>
                {this.state.toggle_ppc_form_modal && <PPCFormModal formToggle = { this.togglePPCModalForm }/>}
            </div>
        )
    }
}

export default GibbonBookDemo

import React from 'react'
import { Carousel } from 'react-bootstrap';
import { BASE_URL, banner_styles } from '../Constant';
import CardImages from './CardImage';

export default function CourseBanners(props) {
    return (
        <div className="row">
            <div className="col-12">
                <Carousel indicators={true} interval={3000} controls={false}>
                    {props.banner_data.map((data, idx_banner) => {
                        return (
                            <Carousel.Item key={`course_banner_img${idx_banner}`} onClick={() => props.bannerClickHandler(props.is_live_class_banner ? data : data[0])}>
                                <div style={{ display: data[2] ? 'block' : 'none', ...banner_styles }}>
                                    <CardImages image_src={`${BASE_URL}${props.is_live_class_banner ? data[5] : data[2]}`} />
                                </div>
                            </Carousel.Item>
                        );
                    })}
                </Carousel>
            </div>
        </div>
    )
}